import test from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from './lib/chess.js';
import {catalog,trainerLink} from './book.js?v=20';
import {cue,explanation} from './trainer.js';
test('Every named opening has a searchable line and a training link',()=>{
 assert.equal(catalog.length,3865);
 for(const l of catalog)assert.ok(trainerLink(l.name).startsWith('#openings/'));
});
test('Recognize an attacked pawn and explain the defense',()=>{
 const c=new Chess();
 const ms=['e4','e5','Nf3','Nc6'].map(s=>c.move(s));
 assert.match(cue(ms[3],ms[2]),/pawn on e5/);
 assert.ok(explanation(ms[3],['Nc6']).squares.includes('e5'));
});
test('Build legal lessons for captures, checks and castling',()=>{
 for(const line of ['e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O','e4 d5 exd5 Qxd5 Nc3 Qa5','e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#']){
  const c=new Chess(),sans=line.split(' ');
  sans.forEach((s,i)=>assert.ok(explanation(c.move(s),sans.slice(i)).why));
 }
});
