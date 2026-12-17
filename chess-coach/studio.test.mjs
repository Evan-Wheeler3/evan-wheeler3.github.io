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
