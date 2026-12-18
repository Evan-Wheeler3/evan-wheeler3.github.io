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

import {openingTrail,bookMove,openingFromPgn} from './book.js';
test('Named lines, annotated PGNs and departures',()=>{
 const c=new Chess();
 const moves=['e4','e5','Nf3','Nc6','Bb5','a6','Ba4','Nf6','Ke2'].map(s=>c.move(s));
 const trail=openingTrail(moves);
 assert.equal(trail[4].name,'C60 · Ruy Lopez');
 assert.match(trail[5].name,/Morphy Defense/);
 assert.equal(trail.at(-1).book,false);
 assert.match(openingFromPgn('1. e4 {clock} c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6'),/B90 · Sicilian Defense: Najdorf/);
});
test('Equal positions from different move orders share Book continuations',()=>{
 const lookup=path=>{
  const c=new Chess();
  for(const san of path)c.move(san);
  return bookMove(c.move('Bg2'));
 };
 const a=lookup(['Nf3','d5','g3','Nf6']), b=lookup(['g3','Nf6','Nf3','d5']);
 assert.ok(a);assert.deepEqual(a,b);
});
