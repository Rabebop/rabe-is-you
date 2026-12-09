// Three portrait rooms and a bonus, 11 × 15, built for a phone held upright.
// Each noun has one word tile; the rules that must never break sit outside the walls.
import { inspect } from './engine.js';
import { canWrite, reach } from './stuck.js';

function makeRoom(id,name,subtitle,build){
 const entities=[],objects=new Set(),width=11,height=15;
 const word=(id,word,x,y)=>entities.push({id,type:'TEXT',word,x,y});
 const object=(id,type,x,y)=>{const k=`${type}:${x},${y}`;if(objects.has(k))return;objects.add(k);entities.push({id,type,x,y});};
 const phrase=(id,s,x,y,vertical=false)=>s.split(' ').forEach((w,i)=>word(`${id}-${i}`,w,x+(vertical?0:i),y+(vertical?i:0)));
 const line=(type,x1,y1,x2,y2)=>{const dx=Math.sign(x2-x1),dy=Math.sign(y2-y1),n=Math.max(Math.abs(x2-x1),Math.abs(y2-y1));for(let i=0;i<=n;i++)object(`${type.toLowerCase()}-${x1+i*dx}-${y1+i*dy}`,type,x1+i*dx,y1+i*dy);};
 const remove=(type,x,y)=>{const i=entities.findIndex(e=>e.type===type&&!e.word&&e.x===x&&e.y===y);if(i>=0)entities.splice(i,1);};
 const extras=build({word,object,phrase,line,remove})??{};
 // `solid` lists the object types whose STOP rule can never be broken in this room.
 return{id,name,subtitle,width,height,walls:[],entities,solid:['WALL'],...extras};
}

// 1 · L'UFFICIO — the boss stands in the only doorway; the mail swallows whatever enters it.
//     0 1 2 3 4 5 6 7 8 9 10
//  0  M I S . . . . . W I S     rules out of reach
//  1  # # # # # D # # # # #     the way out
//  2  # . . . . . . . . . #
//  3  # m m m m m m m m m #     a river of mail
//  4  # . . . . . . . . . #
//  5  # # # # # B # # # # #     the boss in the doorway
//  6  # . . . . . . . . . #
//  7  # . b I S . . . P . #     BOSS IS STOP · PUSH
//  8  # . . . . . . . . . #
//  9  # . . . . . . . . . #
// 10  # . R . . . . . . . #     Rabe
// 11  # . . . . . . d I W #     DOOR IS WIN, wedged in the corner for good
// 12  # # # # # # # # # # #
// 14  R I Y
export const office=makeRoom('office','L’ufficio','La posta si porta via il capo.',({word,object,phrase,line,remove})=>{
 phrase('mail-rule','MAIL IS SINK',0,0);
 phrase('wall-rule','WALL IS STOP',8,0);
 phrase('rabe-rule','RABE IS YOU',0,14);
 phrase('boss-rule','BOSS IS STOP',2,7);
 phrase('door-rule','DOOR IS WIN',7,11);
 word('push','PUSH',8,7);
 line('WALL',0,1,10,1);line('WALL',0,12,10,12);line('WALL',0,1,0,12);line('WALL',10,1,10,12);line('WALL',1,5,9,5);
 remove('WALL',5,1);remove('WALL',5,5);
 for(let x=1;x<=9;x++)object(`mail-${x}`,'MAIL',x,3);
 object('door-body','DOOR',5,1);object('boss-body','BOSS',5,5);object('rabe-body','RABE',2,10);
 return{floor:[[1,2,9,4],[5,5,5,5],[1,6,9,11]]};
});
office.goal='Raggiungi la porta in alto.';
office.done='Ufficio liberato. Si scende in portineria.';
office.hints=[
 'La posta inghiotte tutto ciò che ci entra, e sparisce insieme a lui. Ti serve qualcosa da buttarci dentro per aprire un varco.',
 'Il capo blocca il passaggio perché c’è scritto BOSS IS STOP. Sposta STOP e metti PUSH al suo posto: il capo si lascerà spingere.',
 'Spingi il capo dritto nella posta ed esci dalla porta in alto. Altre strade: anche una parola può finire nella posta. E WIN, incastrato nell’angolo, si legge anche dall’alto in basso.',
];
office.lost=state=>{
 // The river is already open, or something can still be thrown into it, or the boss can still
 // become PUSH or WIN (BOSS IS WIN reads downwards, onto the WIN wedged in the corner).
 const mail=new Set(state.entities.filter(e=>e.type==='MAIL').map(e=>`${e.x},${e.y}`));
 if(mail.size<9)return null;
 const sets=reach(state,office.solid),loose=['boss-rule-0','boss-rule-1','boss-rule-2','push'];
 if(loose.some(id=>sets.has(id)&&[...sets.get(id)].some(cell=>mail.has(cell))))return null;
 if(state.entities.some(e=>e.id==='boss-body')&&canWrite(state,sets,['boss-rule-0'],['boss-rule-1'],['push','door-rule-2']))return null;
 return'Non resta più niente da buttare nella posta: di qui non si passa.';
};

// 2 · LA PORTINERIA — a different building from the office on purpose: the lift landing on the
// left, a tall hall on the right, the street door at the bottom. Dimutu stands in the side
// doorway and DIMUTU IS STOP is wedged for good: what worked on the boss does not work on him.
// The parcels are already in the hall. Two loose words, BOX and IS, and three sentences that
// can be ended downwards: BOX IS YOU on the YOU of RABE IS YOU (out as a parcel), BOX IS RABE
// on its RABE, or DIMUTU IS BOX under the wedged DIMUTU (a parcel has no rule: one walks over it).
//     0 1 2 3 4 5 6 7 8 9 10
//  0  W I S . . . . . D I W     rules out of reach
//  1  # # # # # # # # # # #
//  2  # d I S . . # . . . #     DIMUTU IS STOP, wedged in the corner
//  3  # . . . . . # . x . #
//  4  # . . . R . # . . . #     Rabe, out of the lift
//  5  # . . . . . # . . . #
//  6  # . . b . . M . . x #     BOX · Dimutu in the side doorway
//  7  # . . . . . # . . . #
//  8  # . . . I . # . . . #     IS
//  9  # . . . . . # x . . #     parcels, already past the porter
// 10  # . . . . . # . . . #
// 11  # . . . . . # . . . #
// 12  # R I Y . . # . . . #     RABE IS YOU, wedged in the corner
// 13  # # # # # # # # D # #     the street door
export const lobby=makeRoom('lobby','La portineria','I pacchi sono già dall’altra parte.',({word,object,phrase,line,remove})=>{
 phrase('wall-rule','WALL IS STOP',0,0);
 phrase('door-rule','DOOR IS WIN',8,0);
 phrase('rabe-rule','RABE IS YOU',1,12);
 phrase('dimutu-rule','DIMUTU IS STOP',1,2);
 word('box-word','BOX',3,6);word('is','IS',4,8);
 line('WALL',0,1,10,1);line('WALL',0,13,10,13);line('WALL',0,1,0,13);line('WALL',10,1,10,13);line('WALL',6,2,6,12);
 remove('WALL',8,13);remove('WALL',6,6);
 for(const [x,y]of [[8,3],[9,6],[7,9]])object(`box-${x}-${y}`,'BOX',x,y);
 object('door-body','DOOR',8,13);object('dimutu-body','DIMUTU',6,6);object('rabe-body','RABE',4,4);
 return{floor:[[1,2,5,12],[6,6,6,6],[7,2,9,12],[8,13,8,13]]};
});
lobby.goal='Esci dal portone in basso.';
lobby.done='Fuori dal palazzo. Si va all’ape.';
lobby.hints=[
 'Dimutu non si sposta: DIMUTU IS STOP è incastrata e non si rompe. Di lì non passa nessuno. I pacchi, però, sono già dall’altra parte.',
 'Una parola vale in orizzontale e in verticale. Sopra lo YOU di RABE IS YOU c’è posto per un’altra frase, letta dall’alto in basso.',
 'Metti in colonna BOX, IS e sotto lo YOU incastrato: BOX IS YOU. Adesso sei anche un pacco: portalo al portone. Altra strada: DIMUTU, IS, BOX in colonna, e il portinaio diventa un pacco.',
];
lobby.lost=state=>{
 // Still open while BOX and IS can stand in a column over YOU or RABE (with a parcel left to
 // become you), or under DIMUTU. Once the porter is no longer a porter, or somebody who is YOU
 // is already in the hall, there is nothing to lose.
 if(!state.entities.some(e=>e.type==='DIMUTU'&&!e.word))return null;
 if(inspect(state).controlled.some(e=>e.x>6))return null;
 const sets=reach(state,lobby.solid),parcels=state.entities.some(e=>e.type==='BOX'&&!e.word);
 if(parcels&&canWrite(state,sets,['box-word'],['is'],['rabe-rule-2','rabe-rule-0']))return null;
 if(canWrite(state,sets,['dimutu-rule-0'],['is'],['box-word']))return null;
 return'Da lì BOX e IS non si mettono più in colonna: Dimutu resta dov’è.';
};

// 3 · L'APERITIVO — the sign already says APE IS WIN, top to bottom. There is no aperitivo yet:
// only the clock on the counter. 18:00 IS APE (or IS WIN) has to end on the sign.
//     0 1 2 3 4 5 6 7 8 9 10
//  0  R I Y . . . . . W I S     rules out of reach
//  1  # # # # # # # # # # #
//  2  # # # # . c . # # # #     the clock on the counter
//  3  . . . . . . . . . . .
//  4  . . # . . . . . # . .
//  5  . . . . . . . . . . .
//  6  . . . . . . . . . . A
//  7  . . . . . . . . . . I     the sign
//  8  . . . h . . # . . . W     18:00 · a table in the way
//  9  . . . . . . . . . . .
// 10  . # . . . . . . . . .
// 11  . . . . I . . . # . .     a loose IS
// 12  . . . . . . . . . . .
// 13  . . . . . R . . . . .
export const bar=makeRoom('bar','L’aperitivo','Il bar apre alle 18:00.',({word,object,phrase,line})=>{
 phrase('rabe-rule','RABE IS YOU',0,0);
 phrase('wall-rule','WALL IS STOP',8,0);
 phrase('sign','APE IS WIN',10,6,true);
 word('hour','18:00',3,8);word('is','IS',4,11);
 line('WALL',0,1,10,1);line('WALL',0,2,3,2);line('WALL',7,2,10,2);
 for(const [x,y]of [[2,4],[8,4],[6,8],[1,10],[8,11]])object(`table-${x}-${y}`,'WALL',x,y);
 object('clock','18:00',5,2);object('rabe-body','RABE',5,13);
 return{clock:true,floor:[[4,2,6,2],[0,3,10,14]]};
});
bar.goal='Fai scattare l’ora dell’aperitivo.';
bar.hints=[
 'Sull’insegna a destra c’è scritto APE IS WIN, dall’alto in basso. Ma l’aperitivo non c’è ancora: sul bancone c’è solo l’orologio.',
 'Una parola può servire due frasi insieme, una orizzontale e una verticale. Scrivi 18:00 IS … in modo che finisca sull’insegna.',
 'Metti 18:00 e IS uno accanto all’altra sulla riga di APE e spingili insieme verso destra: 18:00 IS APE. L’orologio diventa l’aperitivo.',
];
bar.lost=state=>{
 // The sign's own IS can never help: APE sits on top of it for good.
 const sets=reach(state,bar.solid);
 return canWrite(state,sets,['hour'],['is'],['sign-0','sign-2'])?null:'Da lì le parole non si possono più mettere in fila: 18:00 IS … non arriva più all’insegna.';
};

// BONUS · IL RIENTRO — the front of the house, seen from the street. The door is shut
// (DOOR IS STOP) and the keys are PUSH: carrying them to the door means crossing the drain,
// the only way on, and DRAIN IS SINK. So the keys are gone on the way. There is a monkey up
// on the gutter, which does not reach the ground. The way up is to stop being Rabe: push
// MONKEY into the place of RABE in RABE IS YOU. Then climb, go in through the neighbour's
// window and write BED IS WIN. The words only fit in a column, top to bottom of the room, so
// the sentence has to be closed from the side the bed is on.
//     0 1 2 3 4 5 6 7 8 9 10
//  0  W I S . K I P . D I S     out of reach
//  1  # # # # # # # # # # #
//  2  # . . B . . . . . . #     BED
//  3  # b . . . . . I . . #     the neighbour's bed · IS
//  4  # . . . . W . . . . #     WIN — a finished column cuts the room in two
//  5  # # # # # # # # | # #
//  6  # # # # # # # # | # #     the gutter
//  7  # # # # # # # # m # #     a monkey on it
//  8  # # # # # # # # | # #
//  9  # # # # H # # # # # #     the front door
// 10  # . . # . . . R . . #     RABE IS YOU, downwards, across the whole street
// 11  # R k o . M . I . . #     Rabe · the keys · the drain · MONKEY
// 12  # . . # . . . Y . . #
// 13  # # # # # # # # # # #
// 14  D I S . . . . . . . .     DOOR IS STOP, out of reach
export const home=makeRoom('home','Il rientro','Uno qualunque.',({word,object,phrase,line,remove})=>{
 phrase('wall-rule','WALL IS STOP',0,0);
 phrase('key-rule','KEY IS PUSH',4,0);
 phrase('drain-rule','DRAIN IS SINK',8,0);
 phrase('door-rule','DOOR IS STOP',0,14);
 phrase('self-rule','RABE IS YOU',7,10,true);
 word('monkey','MONKEY',5,11);
 word('bed-word','BED',3,2);word('room-is','IS',7,3);word('win','WIN',5,4);
 line('WALL',0,1,10,1);line('WALL',0,13,10,13);line('WALL',0,1,0,13);line('WALL',10,1,10,13);
 for(let y=5;y<=9;y++)line('WALL',1,y,9,y);
 for(let y=5;y<=8;y++)remove('WALL',8,y);
 remove('WALL',4,9);
 for(const y of [10,12])object(`wall-3-${y}`,'WALL',3,y);
 object('door','DOOR',4,9);object('drain','DRAIN',3,11);object('keys','KEY',2,11);object('bed','BED',1,3);
 object('monkey-body','MONKEY',8,7);object('rabe-body','RABE',1,11);
 return{drunk:true,floor:[[1,2,9,4],[8,5,8,8],[4,9,4,9],[1,10,2,12],[3,11,3,11],[4,10,9,12]],
  decor:[5,6,7,8].map(y=>({sprite:'pipe',x:8,y}))};
});
home.goal='Vai a letto.';
home.hints=[
 'Il portone è STOP e le chiavi, per arrivarci, devono passare dal tombino. Addio chiavi. Sulla grondaia, però, c’è una scimmia.',
 'RABE IS YOU qui si può toccare. Chi è YOU lo decide la prima parola della frase.',
 'Spingi MONKEY al posto di RABE: MONKEY IS YOU. Sei la scimmia: sali ed entra dalla finestra. BED IS WIN si scrive in colonna e taglia la stanza in due: metti IS sopra WIN, poi chiudi la frase spingendo BED dal lato del letto.',
];
// What the evening has to say about a move.
home.note=(before,after)=>{
 const had=(s,f)=>s.entities.some(f),monkey=s=>inspect(s).controlled.find(e=>e.type==='MONKEY');
 if(had(before,e=>e.id==='keys')&&!had(after,e=>e.id==='keys'))return'Le chiavi ti sono cadute nel tombino. Ottimo inizio.';
 if(!monkey(before)&&monkey(after))return'MONKEY IS YOU. Sei la scimmia sulla grondaia. Ha perfettamente senso.';
 if(monkey(before)&&monkey(after)&&monkey(before).y>4&&monkey(after).y<=4)return'Dentro dalla finestra. Non è casa tua.';
 return null;
};
home.explain={
 RABE:'RABE · sei tu, finché c’è scritto RABE IS YOU. Stasera non è detto.',
 KEY:'KEY · le chiavi di casa. Si spingono, e ti scappano di mano.',
 BED:'BED · un letto. Non il tuo, ma è un letto.',
 DOOR:'DOOR · il portone di casa. È STOP: senza chiavi non si entra.',
 MONKEY:'MONKEY · una scimmia sulla grondaia. Non chiederti perché.',
};

// MAIN rooms lead to the aperitivo; what follows is the bonus.
export const levels=[office,lobby,bar,home];export const MAIN=3;export const level=office;
export const invitation={date:null,time:null,place:null,mapUrl:null};
