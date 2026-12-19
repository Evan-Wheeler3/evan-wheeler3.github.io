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

import {pool,advance} from './trainer.js';
test('Missed or revealed moves must be recalled without help before the round ends',()=>{
 let q=advance(['a','b'],true);
 assert.deepEqual(q,['b','a']);
 q=advance(q,false);
 assert.deepEqual(advance(q,true),['a']);
 assert.deepEqual(advance(q,false),[]);
});
test('Opening shuffle separates learned and new moves for each side and removes shared prefixes',()=>{
 const lines=catalog.filter(l=>l.name.includes('Ruy Lopez'));
 const learned=new Set(['e4','e4 e5']);
 const known=pool(lines,'w',learned,'learned');
 assert.equal(known.length,1);
 const fresh=pool(lines,'w',learned,'new');
 assert.ok(fresh.length>10);
 assert.ok(fresh.every(t=>t.i>0&&t.i%2===0));
 assert.equal(pool(lines,'w',learned,'all').length,known.length+fresh.length);
 assert.ok(pool(lines,'b',learned,'all').every(t=>t.i%2===1));
});

import {courses,schedule} from './courses.js';
test('Course lines are legal and checkpoints belong to the training side',()=>{
 const ids=new Set();
 for(const course of courses)for(const ch of course.chapters){
  const c=new Chess(),moves=ch.moves.map(s=>c.move(s));
  assert.equal(moves.at(-1).color,course.side);
  assert.ok(ch.right!==ch.wrong);
  assert.ok(!ids.has(ch.id));ids.add(ch.id);
  for(const [i,m] of moves.entries())assert.ok(explanation(m,ch.moves.slice(i)).why);
 }
 assert.equal(ids.size,33);
});
test('Clean recalls space reviews apart, assisted drills reset the interval',()=>{
 const first=schedule(null,true,0);
 assert.equal(first.due,86400000);
 assert.equal(schedule(first,true,0).due,3*86400000);
 assert.equal(schedule(first,false,0).due,600000);
});

test('Every guided variation has depth and a note for every new player move',()=>{
 for(const c of courses)for(const l of c.chapters.slice(1)){
  assert.ok(l.moves.length>=15);
  if(l.focus){assert.ok(l.moves[l.focus]&&l.goal&&l.why);continue}
  assert.equal(l.moves.length-l.notes.length,c.chapters[0].moves.length+1);
  assert.ok(l.notes.every(note=>note.trim().length>0));
 }
});
import {choices,blackReply,sampleGames,examCards,frequency} from './italian.js';
test('Italian practice accepts each branch and checks distinct decisions',async()=>{
 const lines=courses.find(c=>c.id==='italian').chapters.slice(1);
 assert.equal(new Set(lines.map(l=>l.moves.join(' '))).size,23);
 for(const l of lines)l.moves.forEach((move,i)=>assert.ok(choices(lines,l.moves.slice(0,i)).includes(move)));
 const cards=examCards(lines);
 assert.equal(new Set(cards.map(c=>c.line.moves.slice(0,c.i).join(' '))).size,5);
 const rows=await sampleGames([{id:'example',color:'w',time_class:'rapid'}],async()=>({pgn:'[BlackElo "1400"]\n1. e4 e5 2. Nf3 Nc6 3. Bc4 {clock} Nf6 4. Ng5'}),{rapid:1280});
 assert.equal(rows[0].near,true);
 assert.ok(frequency(lines,rows).size);
 const prefix=rows[0].moves.slice(0,5);
 const replies=choices(lines,prefix);
 assert.equal(blackReply(lines,prefix,rows,{},()=> (replies.indexOf('Nf6')+2)/(replies.length+2)),'Nf6');
});
