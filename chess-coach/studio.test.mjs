import test from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from './lib/chess.js';
import {fromPgn} from './importer.js';
import {highlights, memory, signals} from './studio.js';
import {studyPosition} from './analyze.js';
import {openingTable} from './insights.js';

test('shared tournament URL and tied identities', async ()=>{
  const game = moves => '[Event "Cup"]\n[Site "https://example.org/cup"]\n[White "A"]\n[Black "B"]\n[Result "1-0"]\n\n'+moves;
  const input = game('1. e4 1-0')+'\n'+game('1. d4 1-0');
  assert.equal((await fromPgn(input,[])).games.length,0);
  const {games}=await fromPgn(input,['A']);
  assert.equal(new Set(games.map(g=>g.id)).size,2);
});
test('quiet threats are recorded', async ()=>{
  const answers=[{pv:['e2e4'],win:54},{pv:['e7e5'],win:51},{pv:['d7d5'],win:65}];
  const f=await studyPosition({search:async()=>[answers.shift()]},new Chess().fen(),'d4');
  assert.equal(f.threat.positional,true);
});
test('overlays and openings',()=>{
  const c=new Chess('4k3/4r3/8/8/8/8/4R3/6K1 w - - 0 1');
  assert.equal(highlights(c,'Pins & skewers','w').get('e7'),'gold');
  assert.equal(highlights(c,'Hanging','w').get('e2'),'red');
  const games=['A','B'].flatMap(v=>Array(3).fill({opening:'One Two Three '+v,color:'w',result:'win'}));
  assert.equal(openingTable(games).length,2);
});
test('history excludes future and duplicate examples, pressure excludes missing data',()=>{
  const games=[1,2,3].map(id=>({id,played_at:id}));
  const moments=[1,1,2,3].map(game_id=>({game_id,theme:'plan',kind:'mistake',ply:6,win_loss:15}));
  assert.equal(memory({games,moments},moments[2]).length,1);
  assert.equal(signals(games)[4].n,0);
});

import {activity, transfer} from './journey.js';
test('weekly streak spans Sunday and Monday without counting duplicate drills',()=>{
  const now = new Date(2026,0,5,18);
  const attempts = [4,5,5].map(d=>({at:+new Date(2026,0,d,10)}));
  const report = activity(attempts,now);
  assert.equal(report.streak,2);
  assert.equal(report.lastWeek.length,1);
  assert.equal(report.thisWeek.length,2);
  assert.equal(report.days.at(-1).count,2);
  assert.equal(activity([],now).streak,0);
});
test('before and after reports require games on both sides',()=>{
  const m={id:'a',theme:'plan'};
  const state={moments:[m],attempts:[{moment_id:'a',at:2}],games:[{played_at:1,analyzed_at:4,moments:[m]}]};
  assert.match(transfer(state,'plan'),/Analyze games/);
  state.games.push({played_at:3,analyzed_at:4,moments:[]});
  assert.match(transfer(state,'plan'),/appeared in 0 of 1/);
});

import {library,session} from './insights.js';
test('session sizes respect due dates and never repeat positions',()=>{
  const pool=Array.from({length:42},(_,id)=>({id,kind:id%6?'mistake':'control',theme:id%2?'plan':'opening',due_at:id<40?0:Date.now()+86400000,streak:0}));
  for(const size of [1,6,12,25,31,Infinity]) {
    const ids=session(pool,{theme:'plan'},size);
    assert.equal(new Set(ids).size,Math.min(size,40));
    assert.ok(ids.every(id=>id<40));
  }
});
test('mastery overlaps scheduled review but never inflates available counts',()=>{
  assert.deepEqual(library([{due_at:0},{due_at:10,streak:3},{due_at:12,streak:4}],10),{fresh:1,review:1,mastered:2,ready:2});
});

import {changes,score} from './explore.js';
test('bishop retreat exposes the queen and allows a mating threat',()=>{
  const fen='r2r2k1/2q2ppp/4p3/p1B1P3/P1bP4/6Q1/5P1P/2R1R1K1 b - - 2 1';
  assert.match(changes(fen,'f5').join(' '),/queen on c7 now defends the pawn on g7/);
  const c=new Chess(fen);
  c.move('Bd5');
  const notes=changes(c.fen(),'Bf8').join(' ');
  assert.match(notes,/rook on c1 now attacks the queen on c7/);
  assert.match(notes,/Qxg7#/);
});
test('branch evaluations retain the original player perspective',()=>{
  assert.equal(score({cp:526},'w','b'),'-5.26');
  assert.equal(score({mate:-2},'b','b'),'Mate against Black in 2');
});

import { material, evaluation } from './balance.js';
test('material follows captures, en passant and promotion',()=>{
  const c=new Chess();
  assert.deepEqual(material(c),{w:39,b:39,label:'Equal'});
  for(const san of ['e4','a6','e5','d5','exd6']) c.move(san);
  assert.equal(material(c).label,'White +1');
  const promo=new Chess('7k/P7/8/8/8/8/8/7K w - - 0 1');
  promo.move('a8=Q+');
  assert.equal(material(promo).label,'White +9');
});
test('meter is stable across turns and distinguishes a forced mate from a completed game',()=>{
  const c=new Chess();
  const a=evaluation(c,{cp:-143});
  c.move('f3');
  assert.deepEqual(evaluation(c,{cp:143}),a);
  assert.ok(a.width<50);
  assert.equal(a.label,'Black +1.43');
  c.move('e5'); c.move('g4');
  assert.equal(evaluation(c,{mate:1}).label,'Black M1');
  c.move('Qh4#');
  assert.deepEqual(evaluation(c),{label:'Black wins',width:0});
  assert.deepEqual(evaluation(new Chess('7k/8/8/8/8/8/8/7K w - - 0 1')),{label:'Draw',width:50});
});

import {storedReading} from './balance.js';
test('saved percentages remain distinct from live evaluations and use the player color',()=>{
  assert.deepEqual(storedReading(20,'b'),{label:'Saved · White 80%',width:80});
  assert.deepEqual(storedReading(0,'w'),{label:'Saved · Black 100%',width:0});
  assert.equal(storedReading(undefined,'b'),null);
});
