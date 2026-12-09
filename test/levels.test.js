import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,inspect,propertiesFor,NOUNS} from '../engine.js';
import {office,lobby,bar,home,levels,MAIN} from '../level.js';
import {Campaign} from '../campaign.js';
import {routes,direction} from '../solutions.js';
import {reach,verdict} from '../stuck.js';
const play=(game,moves)=>{for(const l of moves)assert(game.move(direction[l]),`Blocked ${l}`);};
const route=id=>routes.find(r=>r.id===id);
const at=(game,id)=>{const e=game.state.entities.find(e=>e.id===id);return e&&[e.x,e.y];};
for(const r of routes)test(`complete, reversible route that never looks lost: ${r.id}`,()=>{
 const level=levels.find(l=>l.id===r.room),g=new Game(level);
 for(const stage of r.stages)for(const l of stage.moves){const before=g.state;assert(g.move(direction[l]),`Blocked ${l} in ${stage.name}`);assert.equal(verdict(g.state,level,before),null);}
 assert(g.state.won);while(g.undo());assert.deepEqual(g.state,g.initial);g.restart();assert.deepEqual(g.state,g.initial);
});
test('portrait rooms, one word per noun, the permanent rules cannot be touched',()=>{
 for(const l of levels){
  assert.deepEqual([l.width,l.height],[11,15]);assert.deepEqual(l.walls,[]);
  const nouns=l.entities.filter(e=>e.word&&NOUNS.has(e.word)).map(e=>e.word);assert.equal(new Set(nouns).size,nouns.length);
  const cells=new Set();for(const e of l.entities){assert(e.x>=0&&e.x<l.width&&e.y>=0&&e.y<l.height);if(e.word){const k=`${e.x},${e.y}`;assert(!cells.has(k));cells.add(k);}}
  const state=new Game(l).state,sets=reach(state,l.solid);
  for(const e of state.entities.filter(e=>/^(rabe|wall|mail)-rule/.test(e.id)))assert.equal(sets.get(e.id).size,1,`${l.id}: ${e.id} can move`);
  assert(inspect(state).rules.some(r=>r.text==='WALL IS STOP'));assert.equal(verdict(state,l),null);
 }
});
test('office: the boss goes from STOP to PUSH and disappears with one envelope',()=>{
 const g=new Game(office),r=route('officeBossSink'),props=()=>[...propertiesFor(g.state.entities.find(e=>e.id==='boss-body'),inspect(g.state).rules)];
 assert.deepEqual(props(),['STOP']);play(g,r.stages[0].moves);assert.deepEqual(props(),[]);
 play(g,r.stages[1].moves);assert.deepEqual(props(),['PUSH']);play(g,r.stages[2].moves);
 assert(!g.state.entities.some(e=>e.id==='boss-body'));assert.equal(g.state.entities.filter(e=>e.type==='MAIL').length,8);assert(!g.state.won);
});
test('office: walking into the mail is reported, and undo recovers',()=>{
 const g=new Game(office);play(g,route('officeBossSink').stages.slice(0,3).map(s=>s.moves).join(''));
 play(g,'L');const before=g.state;play(g,'U');
 const v=verdict(g.state,office,before);assert.equal(v.kind,'dead');assert.match(v.text,/posta/);
 g.undo();assert.equal(verdict(g.state,office),null);
});
test('office: DOOR IS WIN is wedged in the corner, so BOSS IS WIN has to be written downwards',()=>{
 const g=new Game(office),sets=reach(g.state,office.solid);
 for(const id of ['door-rule-0','door-rule-1','door-rule-2'])assert.equal(sets.get(id).size,1,`${id} can move`);
 const r=route('officeBossWin');for(const s of r.stages.slice(0,2))play(g,s.moves);
 assert.deepEqual([at(g,'boss-rule-0'),at(g,'boss-rule-1'),at(g,'door-rule-2')],[[9,9],[9,10],[9,11]]);
 const rules=inspect(g.state).rules.map(r=>r.text);assert(rules.includes('BOSS IS WIN'));assert(rules.includes('DOOR IS WIN'));assert(!rules.includes('BOSS IS STOP'));
});
test('office: with nothing left to throw into the mail the room is reported as lost',()=>{
 const g=new Game(office);assert.equal(verdict(g.state,office),null);
 const gone=new Set(['boss-rule-0','boss-rule-1','boss-rule-2','push']);
 g.state.entities=g.state.entities.filter(e=>!gone.has(e.id));
 assert.equal(verdict(g.state,office).kind,'stuck');
 // …but not once the river has a gap
 g.state.entities=g.state.entities.filter(e=>e.id!=='mail-5');assert.equal(verdict(g.state,office),null);
});
test('bar: 18:00 IS APE turns the clock into the aperitivo, which is already WIN',()=>{
 const g=new Game(bar),r=route('barApe');assert.equal(inspect(g.state).time,'17:59');assert(!g.state.entities.some(e=>e.type==='APE'));
 for(const s of r.stages.slice(0,3))play(g,s.moves);
 assert.equal(inspect(g.state).time,'18:00');assert.equal(g.state.entities.find(e=>e.id==='clock').type,'APE');assert.deepEqual(at(g,'clock'),[5,2]);
 assert(!g.state.won);play(g,r.stages[3].moves);assert(g.state.won);
});
test('bar: the sign slides as one piece and never breaks',()=>{
 const g=new Game(bar);play(g,'UUUUUUUU'+'RRRRR'+'DD');
 assert.deepEqual([at(g,'sign-0'),at(g,'sign-1'),at(g,'sign-2')],[[10,8],[10,9],[10,10]]);assert(inspect(g.state).rules.some(r=>r.text==='APE IS WIN'));
});
test('bar: a word pushed against the left edge is a dead end, and it is recognised',()=>{
 const g=new Game(bar);play(g,'UULLL');assert.deepEqual(at(g,'is'),[1,11]);assert.equal(verdict(g.state,bar),null);
 const before=g.state;play(g,'L');assert.deepEqual(at(g,'is'),[0,11]);
 const v=verdict(g.state,bar,before);assert.equal(v.kind,'stuck');g.undo();assert.equal(verdict(g.state,bar),null);
});
test('lobby: Dimutu is STOP for good, and a parcel beyond him can become YOU',()=>{
 const g=new Game(lobby),r=route('lobbyParcel'),rules=()=>inspect(g.state).rules.map(r=>r.text);
 const sets=reach(g.state,lobby.solid);for(const id of ['dimutu-rule-0','dimutu-rule-1','dimutu-rule-2'])assert.equal(sets.get(id).size,1,`${id} can move`);
 assert.deepEqual([...propertiesFor(g.state.entities.find(e=>e.id==='dimutu-body'),inspect(g.state).rules)],['STOP']);
 play(g,r.stages[0].moves);
 assert(rules().includes('BOX IS YOU'));assert(rules().includes('RABE IS YOU'));assert(rules().includes('DIMUTU IS STOP'));
 assert.equal(inspect(g.state).controlled.length,4);assert(!g.state.won);
 // nothing is ever PUSH and STOP at once
 for(const e of g.state.entities.filter(e=>!e.word)){const p=propertiesFor(e,inspect(g.state).rules);assert(!(p.has('PUSH')&&p.has('STOP')));}
 play(g,r.stages[1].moves);assert(g.state.won);assert.deepEqual(at(g,'dimutu-body'),[6,6]);
});
test('lobby: DIMUTU IS BOX turns the porter into a parcel one can walk over',()=>{
 const g=new Game(lobby),r=route('lobbyPorterBox');play(g,r.stages[0].moves);
 assert.equal(g.state.entities.find(e=>e.id==='dimutu-body').type,'BOX');assert.equal(verdict(g.state,lobby),null);
});
test('lobby: a word stuck in a corner is a dead end, and it is recognised',()=>{
 const g=new Game(lobby);assert.equal(verdict(g.state,lobby),null);
 const is=g.state.entities.find(e=>e.id==='is');is.x=5;is.y=2;
 assert.equal(verdict(g.state,lobby)?.kind,'stuck');
 is.x=1;is.y=5;assert.equal(verdict(g.state,lobby),null);
});
test('bonus: the keys never reach the shut door, they go down the drain',()=>{
 const g=new Game(home),has=id=>g.state.entities.some(e=>e.id===id),rules=inspect(g.state).rules.map(r=>r.text);
 for(const r of ['DOOR IS STOP','KEY IS PUSH','DRAIN IS SINK'])assert(rules.includes(r));
 const sets=reach(g.state,home.solid);for(const id of ['door-rule-0','door-rule-1','door-rule-2'])assert.equal(sets.get(id).size,1);
 assert(has('keys')&&has('drain'));play(g,'R');assert(!has('keys')&&!has('drain'));
 play(g,'RRU');assert.deepEqual(at(g,'rabe-body'),[4,10]);assert(!g.move('up'));   // the door is STOP
});
test('bonus: MONKEY takes the place of RABE, the monkey climbs and closes BED IS WIN from the bed side',()=>{
 const g=new Game(home),r=route('homeMonkey'),rules=()=>inspect(g.state).rules.map(r=>r.text),you=()=>inspect(g.state).controlled.map(e=>e.id);
 for(const s of r.stages.slice(0,2))play(g,s.moves);assert.deepEqual(you(),['rabe-body']);
 play(g,r.stages[2].moves);assert(rules().includes('MONKEY IS YOU'));assert(!rules().includes('RABE IS YOU'));assert.deepEqual(you(),['monkey-body']);
 assert.equal(g.state.entities.find(e=>e.id==='rabe-body').type,'RABE');
 for(const s of r.stages.slice(3,6))play(g,s.moves);assert(rules().includes('BED IS WIN'));assert(!g.state.won);
 play(g,r.stages[6].moves);assert(g.state.won);
});
test('bonus: breaking RABE IS YOU without the swap is fatal, and closing the column from the wrong side cuts off the bed',()=>{
 const g=new Game(home);play(g,'RRRR');let before=g.state;play(g,'R');assert.equal(verdict(g.state,home,before).kind,'dead');g.restart();
 play(g,route('homeMonkey').stages.slice(0,4).map(s=>s.moves).join(''));
 const set=(id,x,y)=>Object.assign(g.state.entities.find(e=>e.id===id),{x,y});
 set('bed-word',5,2);play(g,'LL');assert(inspect(g.state).rules.some(r=>r.text==='BED IS WIN'));
 assert.deepEqual(at(g,'monkey-body'),[6,3]);for(const d of ['left','left','left'])g.move(d);assert(!g.state.won||!inspect(g.state).rules.some(r=>r.text==='BED IS WIN'));
});
test('campaign transitions, undo crosses the transition, restart resets every room',()=>{
 const c=new Campaign(),routeOf=id=>route(id).stages.map(s=>s.moves).join('');
 play(c,routeOf('officeBossSink'));assert(c.advance());assert.equal(c.index,1);assert.deepEqual(c.game.state.entities,lobby.entities);
 assert(c.undo());assert.equal(c.index,0);assert(!c.game.state.won);assert(c.move('up'));assert(c.advance());
 play(c,routeOf('lobbyParcel'));assert(c.advance());assert.equal(c.index,2);assert.deepEqual(c.game.state.entities,bar.entities);
 play(c,routeOf('barApe'));assert.equal(c.index,MAIN-1);assert(c.game.state.won);
 c.restartRoom();assert.equal(c.index,2);assert.equal(c.game.state.moves,0);c.restartAll();assert.equal(c.index,0);assert(!c.canUndo);
});
