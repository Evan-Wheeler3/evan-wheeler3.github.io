import test from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from './lib/chess.js';
import {fromPgn,fromChessCom,formats,weeklyDelta} from './importer.js';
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

import {lessons} from './lessons.js';
const topics=(fen,san,line)=>lessons(fen,san,line).map(i=>i.title);
test('bishop example prioritizes the revealed attack and mate over a misleading pin',()=>{
  const fen='r2r2k1/2q2ppp/4p3/p1B1P3/P1bP4/6Q1/5P1P/2R1R1K1 b - - 2 1';
  const ideas=lessons(fen,'Bd5',['Bd5','Bf8','Rxf8','Rxc7']);
  assert.equal(ideas[0].title,'Discovered attack');
  assert.match(ideas[0].text,/Qxg7#/);
  assert.ok(!ideas.some(i=>i.title==='Relative pin'));
  assert.equal(lessons(fen,'f5')[0].title,'King safety');
});
test('fork, pin and skewer describe different geometries',()=>{
  assert.ok(topics('4k2r/8/8/4N3/8/8/P7/K7 w - - 0 1','Nf7').includes('Fork')===false);
  assert.ok(topics('4k2r/8/8/1N6/8/8/P7/K7 w - - 0 1','Nc7+').includes('Fork')===false);
  assert.ok(topics('r3k3/8/8/1N6/8/8/P7/K7 w - - 0 1','Nc7+').includes('Fork'));
  assert.ok(topics('4k3/4n3/8/8/8/8/P7/K2R4 w - - 0 1','Re1').includes('Absolute pin'));
  assert.ok(topics('4r3/4k3/8/8/8/8/P7/K2R4 w - - 0 1','Re1+').includes('Skewer'));
});
test('pawn races and rook placement',()=>{
  assert.ok(topics('7k/8/8/3P4/8/8/8/K1R5 w - - 0 1','Rd1').includes('Rook behind a passer'));
  assert.ok(topics('7k/8/8/3P4/8/8/8/K1R5 w - - 0 1','d6').includes('Passed pawn'));
  assert.ok(topics('7k/8/8/3P4/8/8/8/K1R5 w - - 0 1','Re1').includes('Open file'));
  assert.ok(topics('7k/8/8/3P4/8/8/8/K1R5 w - - 0 1','Kb2').includes('Active king'));
});
test('opening principles and pawn-supported outposts',()=>{
  const ideas=topics(new Chess().fen(),'Nf3');
  assert.equal(ideas[0],'Development');
  assert.ok(ideas.includes('Piece activity') && ideas.includes('Central control'));
  assert.ok(topics('7k/8/8/8/2P5/5N2/8/K7 w - - 0 1','Nd4').includes('Outpost')===false);
  assert.ok(topics('7k/8/8/8/2P5/2N5/8/K7 w - - 0 1','Nd5').includes('Outpost'));
});
test('overload, pawn damage and queen trades',()=>{
  assert.ok(topics('7k/8/8/8/2n1n3/3q4/8/K1R2R2 w - - 0 1','Rfe1').includes('Possible overload'));
  assert.ok(topics('7k/8/8/8/8/2n5/1PP5/K7 w - - 0 1','bxc3').includes('Doubled pawns'));
  assert.ok(topics('4k3/4q3/8/8/8/8/P7/K3Q3 w - - 0 1','Qxe7+',['Qxe7+','Kxe7']).includes('Queen trade'));
});
test('material concessions require a Stockfish preference and an actual capture',()=>{
  const fen='6k1/5ppp/8/8/2B5/8/8/6K1 w - - 0 1';
  const line=['Bxf7+','Kxf7','Kf2'];
  assert.ok(lessons(fen,line[0],line,true).some(i=>i.title==='Possible sacrifice'));
  assert.ok(!topics(fen,line[0],line).includes('Possible sacrifice'));
});

test('Chess.com sync counts formats separately, skips repeats and keeps a weekly baseline',async t=>{
  const root='https://api.chess.com/pub/player/me/games/';
  const archives=['old','recent'].map(x=>root+x);
  const now=Math.floor(Date.now()/1000);
  const game=(i,type)=>({
    url:'https://www.chess.com/game/live/'+(1000*formats.indexOf(type)+100+i),
    pgn:'[White "Me"]\n[Black "Other"]\n[Result "1-0"]\n\n1. e4 e5 1-0',
    time_class:type,rules:'chess',white:{username:'Me',rating:1300-i},rated:true,end_time:now-i*100
  });
  const recent=formats.flatMap(type=>Array.from({length:51},(_,i)=>game(i,type)));
  const old=formats.map(type=>({...game(52,type),end_time:now-8*86400}));
  const stats={chess_blitz:{last:{rating:1300}}};
  const fetched=[];
  t.mock.method(globalThis,'fetch',async url=>{
    fetched.push(url);
    return Response.json(url.endsWith('archives')?{archives}:url.endsWith('stats')?stats:
      {games:url===archives[1]?[...recent,recent[0]]:old});
  });
  const {found,profile}=await fromChessCom('Me',{known:new Set()});
  assert.equal(found.length,150);
  for(const type of formats) {
    const games=found.filter(g=>g.time_class===type);
    assert.equal(games.length,50);
    assert.equal(games.at(-1).played_at,(now-4900)*1000);
  }
  assert.equal(weeklyDelta(profile,'blitz'),52);
  assert.equal(weeklyDelta(profile,'rapid'),null);
  const known=new Set(found.map(g=>g.id));
  fetched.length=0;
  recent.push(game(-1,'bullet'));
  const next=await fromChessCom('me',{known,previous:profile,full:false});
  assert.deepEqual(next.found.map(g=>g.time_class),['bullet']);
  assert.equal(fetched.includes(archives[0]),false);
  assert.equal(weeklyDelta(next.profile,'blitz'),52);
});

test('Chess.com rate limit stops requests immediately',async t=>{
  const fetch=t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:429}));
  await assert.rejects(fromChessCom('me',{known:new Set()}),/asked us to wait/);
  assert.equal(fetch.mock.callCount(),1);
});

import {gameLesson,earlierPattern} from './insights.js';
test('game practice prioritizes the largest due mistakes and keeps extra practice unscored',()=>{
  const g={moments:[10,50,35,70,20].map((win_loss,id)=>({id,win_loss,due_at:id===3?200:0,kind:'mistake'}))};
  g.moments.push({id:5,kind:'control',due_at:0});
  assert.deepEqual(gameLesson(g,100),{ids:[1,2,4],remaining:2,repeat:false});
  for(const m of g.moments) m.due_at=300;
  assert.deepEqual(gameLesson(g,100),{ids:[3,1,2],remaining:0,repeat:true});
  assert.deepEqual(gameLesson({moments:[]}).ids,[]);
  assert.deepEqual(gameLesson({moments:[g.moments[5]]},301).ids,[5]);
});
test('recap counts each prior game once and excludes later games and other formats',()=>{
  const g={analyzed_at:100,time_class:'rapid',played_at:50,moments:Array(2).fill({theme:'plan',kind:'mistake'})};
  assert.deepEqual(earlierPattern([g,{...g,time_class:'blitz'},{...g,played_at:90},{...g,moments:[]}],{...g,played_at:70},'plan'),{hits:1,total:2});
});

import { priorities } from './insights.js';
import { consequence } from './explore.js';
test('due misses and recent decisions influence practice without changing the schedule',()=>{
 const moments=['opening','plan'].map((theme,id)=>({id,theme,game_id:id,kind:'mistake',win_loss:10,due_at:1,streak:id?0:3,lastMiss:id?'search':null}));
 const games=moments.map(m=>({id:m.id,analyzed_at:1,moments:[m]}));
 const list=priorities({games,moments,attempts:[{moment_id:1,failed_step:'search'}]});
 assert.equal(list[0].theme,'plan');
 assert.deepEqual(session(moments,null,1),[1]);
});
test('first drill survives rolling history and excludes analysis failures',()=>{
 const m={theme:'plan',firstPractice:20};
 const games=[10,30,40].map(t=>({played_at:t,analyzed_at:60,moments:[m],summary:{error:t===40}}));
 assert.match(transfer({moments:[m],attempts:[],games},'plan'),/appeared in 1 of 1/);
});
test('explanations distinguish a trade from an uncompensated capture',()=>{
 const c=new Chess();c.move('e4');c.move('d5');
 assert.equal(consequence(c.fen(),['exd5','Qxd5']),'');
 assert.match(consequence(c.fen(),['Nf3','dxe4']),/pawn on e4/);
 assert.equal(consequence(new Chess().fen(),['f3','e5','g4','Qh4#']).includes('checkmate'),true);
});
