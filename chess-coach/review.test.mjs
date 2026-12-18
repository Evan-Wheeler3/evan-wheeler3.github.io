import test from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from './lib/chess.js';
import {gradeMove} from './analyze.js';
test('Review grades use the mover’s score and engine move',()=>{
 const m=new Chess().move('e4');
 for(const [expected,best,before,after] of [
  ['Best','e2e4',53,51],['Good','d2d4',56,53],['Mistake','d2d4',55,43],
  ['Miss','d2d4',80,50],['Blunder','d2d4',53,0]
 ])assert.equal(gradeMove(m,best,before,after).label,expected);
 assert.equal(gradeMove(m,'d2d4',100,70,[],true).label,'Miss');
 assert.equal(gradeMove(m,null,55,0),null);
});
test('Brilliant requires top choice and accepted material investment in the supplied line',()=>{
 const c=new Chess();
 for(const san of ['e4','e5','Nf3','Nc6','Ng5','d6'])c.move(san);
 const m=c.move('Nxf7'),pv=['g5f7','e8f7','d2d3','g8f6'];
 // Synthetic engine scores exercise the rule, not a claim about this opening.
 assert.equal(gradeMove(m,pv[0],65,64,pv).label,'Brilliant');
 assert.equal(gradeMove(m,pv[0],20,19,pv).label,'Best');
 assert.equal(gradeMove(m,pv[0],65,65,[]).label,'Best');
});
