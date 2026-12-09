// "Hai sbagliato" detection. It only reports states that are certainly lost:
// nobody is YOU, or a room's own `lost` check proves the needed words can no longer line up.
// It is deliberately cautious — a hard but still solvable position never triggers it.
import { inspect } from './engine.js';

const key=(x,y)=>`${x},${y}`;

// For every word: the cells it could still be pushed to, looking only at the grid edge, the
// room's permanent walls and words that can no longer move at all. A push needs a free cell
// behind the word (to stand on) and a free cell in front of it. Other movable things are
// ignored, so the answer errs on the side of "still possible".
export function reach(state,solid=[]){
 const words=state.entities.filter(e=>e.word);
 const walls=new Set(state.entities.filter(e=>!e.word&&solid.includes(e.type)).map(e=>key(e.x,e.y)));
 const inside=(x,y)=>x>=0&&y>=0&&x<state.width&&y<state.height;
 let frozen=new Set(),sets;
 for(;;){
  sets=new Map();
  for(const word of words){
   const own=key(word.x,word.y),free=(x,y)=>inside(x,y)&&!walls.has(key(x,y))&&(!frozen.has(key(x,y))||key(x,y)===own);
   const seen=new Set([own]),queue=[[word.x,word.y]];
   for(let i=0;i<queue.length;i++){
    const [x,y]=queue[i];
    for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){
     const k=key(x+dx,y+dy);
     if(seen.has(k)||!free(x+dx,y+dy)||!free(x-dx,y-dy))continue;
     seen.add(k);queue.push([x+dx,y+dy]);
    }
   }
   sets.set(word.id,seen);
  }
  const next=new Set(words.filter(w=>sets.get(w.id).size===1).map(w=>key(w.x,w.y)));
  if(next.size===frozen.size)return sets;
  frozen=next;
 }
}

// Can one word from each list still stand in a row or a column, in that order?
export function canWrite(state,sets,first,second,third){
 const alive=ids=>ids.filter(id=>sets.has(id));
 for(const a of alive(first))for(const b of alive(second))for(const c of alive(third)){
  for(const cell of sets.get(a)){
   const [x,y]=cell.split(',').map(Number);
   for(const [dx,dy]of [[1,0],[0,1]]){
    if(sets.get(b).has(key(x+dx,y+dy))&&sets.get(c).has(key(x+2*dx,y+2*dy)))return true;
   }
  }
 }
 return false;
}

// Returns null while the room can still be won, otherwise {kind, text}.
export function verdict(state,level,previous){
 if(state.won)return null;
 const {controlled,rules}=inspect(state);
 if(!controlled.length){
  const before=previous?inspect(previous).controlled:[];
  const gone=before.filter(e=>!state.entities.some(n=>n.id===e.id));
  const changed=before.some(e=>state.entities.some(n=>n.id===e.id&&n.type!==e.type));
  if(gone.length)return{kind:'dead',text:rules.some(r=>r.result==='SINK')?'La posta ha inghiottito anche te.':'Sei sparito dalla stanza.'};
  if(changed)return{kind:'dead',text:'Ti sei trasformato in qualcos’altro: ora nessuno è YOU.'};
  return{kind:'dead',text:'Nessuno è più YOU: la regola si è rotta.'};
 }
 const text=level.lost?.(state)??null;
 return text?{kind:'stuck',text}:null;
}
