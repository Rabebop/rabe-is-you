// Routes verified with the actual engine (see test/levels.test.js); not proven minimums.
export const routes=[
 {id:'officeBossSink',room:'office',stages:[
  {name:'Togliere STOP al capo',moves:'RRUUU'},
  {name:'BOSS IS PUSH',moves:'RDRRRRULLLL'},
  {name:'Il capo finisce nella posta',moves:'UUU'},
  {name:'Uscire dalla porta',moves:'UUU'}]},
 {id:'officeBossWin',room:'office',stages:[
  {name:'IS in basso, poi contro il muro di destra',moves:'UULUURRDDDLDRRRRRR'},
  {name:'BOSS sopra IS, contro lo stesso muro',moves:'UULLLLLLLUURDDLDRRRRRRR'},
  {name:'BOSS IS WIN in verticale: toccare il capo',moves:'ULLLUUU'}]},
 {id:'officeWordSink',room:'office',stages:[
  {name:'Togliere STOP al capo',moves:'RRUUU'},
  {name:'Allineare STOP alla porta',moves:'DLLLUURRR'},
  {name:'STOP finisce nella posta',moves:'DRUUU'},
  {name:'Uscire dalla porta',moves:'UUU'}]},
 {id:'lobbyParcel',room:'lobby',stages:[
  {name:'BOX IS YOU in colonna sopra lo YOU di RABE IS YOU',moves:'RDDDDLUUULDDDD'},
  {name:'Il pacco esce dal portone',moves:'RDDDD'}]},
 {id:'lobbyPorterBox',room:'lobby',stages:[
  {name:'DIMUTU IS BOX in colonna sotto DIMUTU: il portinaio diventa un pacco',moves:'DDLDDDRUUURULLLRDLDLUU'},
  {name:'Passargli sopra e uscire',moves:'RRRRDRRRDDDDDDD'}]},
 {id:'lobbyParcelRabe',room:'lobby',stages:[
  {name:'BOX IS RABE sopra la parola RABE: i pacchi diventano Rabe',moves:'RDDDDLLLURRULLULDDDD'},
  {name:'Un Rabe dall’altra parte esce dal portone',moves:'RDDDD'}]},
 {id:'barApe',room:'bar',stages:[
  {name:'IS sulla riga di APE',moves:'LUUUUUU'},
  {name:'18:00 accanto a IS',moves:'DDLUU'},
  {name:'18:00 IS APE',moves:'LURRRRR'},
  {name:'Raggiungere l’aperitivo',moves:'UUULLU'}]},
 {id:'barSign',room:'bar',stages:[
  {name:'IS sulla riga 10',moves:'LUU'},
  {name:'18:00 accanto a IS',moves:'LUULUURDD'},
  {name:'Spingere la frase a destra',moves:'LDRRRRR'},
  {name:'Abbassare l’insegna: 18:00 IS WIN',moves:'UUUUURRRDD'},
  {name:'Toccare l’orologio',moves:'UUUULLLLLU'}]},
 {id:'homeMonkey',room:'home',stages:[
  {name:'Le chiavi finiscono nel tombino',moves:'RRR'},
  {name:'MONKEY accanto a RABE',moves:'RDRUL'},
  {name:'MONKEY al posto di RABE: MONKEY IS YOU',moves:'UR'},
  {name:'Su per la grondaia e dentro dalla finestra',moves:'UUUU'},
  {name:'IS sopra WIN',moves:'LL'},
  {name:'BED spinto dal lato del letto: BED IS WIN',moves:'ULLDLLURR'},
  {name:'A letto, dal vicino',moves:'DLLL'}]},
];
export const direction={U:'up',R:'right',D:'down',L:'left'};
