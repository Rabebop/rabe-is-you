import { Game } from './engine.js';
import { levels, MAIN } from './level.js';

export class Campaign {
  constructor(start=0) { this.index=start;this.game=new Game(levels[start]);this.previous=[]; }
  get level() { return levels[this.index]; }
  get finished() { return this.index===MAIN-1 && this.game.state.won; }
  get canUndo() { return this.game.history.length>0 || this.previous.length>0; }
  move(dir) { return this.game.move(dir); }
  advance() {
    if(!this.game.state.won || this.index>=levels.length-1)return false;
    this.game.levelId=this.level.id;this.previous.push(this.game);this.index++;this.game=new Game(this.level);return true;
  }
  undo() {
    if(this.game.undo())return true;
    if(!this.previous.length)return false;
    this.game=this.previous.pop();this.index--;return this.game.undo();
  }
  restartRoom() { this.game.restart(); }
  restartAll() { this.index=0;this.previous=[];this.game=new Game(this.level); }
}
