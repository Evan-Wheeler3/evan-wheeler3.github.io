import {units,sampleGames,frequency,choices,blackReply,examCards} from './italian.js?v=25';
import {courses,schedule} from './courses.js?v=25';
import {catalog,bookMove} from './book.js?v=21';
import {Chess} from './lib/chess.js';
import {Board} from './board.js';
import {lessons} from './lessons.js?v=21';

const clean=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const link=l=>'#openings/'+encodeURIComponent(l.path);
const label=(i,s)=>Math.floor(i/2+1)+(i%2?'… ':'. ')+s;
const pieces={n:'knight',b:'bishop',q:'queen',k:'king',r:'rook',p:'pawn'};
const themes=[
 [/Najdorf/,'Watch b5. With …a6 Black denies White a bishop or knight landing there and prepares queenside space. Look for …e5 chasing the d4 knight and leaving d5 weak.'],
 [/Sicilian/,'Black challenges d4 from the flank. After …cxd4, compare White’s lead in development with Black’s open c-file pressure. Where will each king castle?'],
 [/Ruy Lopez|Spanish Game/,'The c6 knight often guards e5. Before taking it, check whether …Qd4 would fork a pawn and a knight. Look for c3 and d4 to build a pawn center.'],
 [/Italian|Giuoco/,'Watch the bishop’s diagonal to f7. If Black castles safely, White can shift to a central break with c3 and d4. Check whether e4 is protected first.'],
 [/Caro-Kann/,'Black uses …c6 to support …d5. Watch the c8 bishop. Can it get outside the pawn chain before …e6 closes the diagonal?'],
 [/French Defense/,'When White advances to e5, d4 anchors the pawn chain. Watch for …c5 and …Qb6 attacking that base. Count the defenders of d4.'],
 [/London System/,'White usually brings the c1 bishop out before e3. That leaves b2 less protected. Check for …Qb6 and pressure against d4.'],
 [/Queen.s Gambit/,'White uses c4 to undermine d5. After …dxc4, check whether e4 can take space and whether the bishop can regain the pawn.'],
 [/King.s Indian Defense/,'After the center closes, compare White’s queenside space with Black’s kingside play. Watch for …f5 against e4.'],
 [/Nimzo-Indian/,'The bishop on b4 can pin the c3 knight. Weigh the bishop pair against doubled c-pawns if Black trades.'],
 [/English Opening/,'The c4 pawn controls d5. Watch for a knight on c3 and a bishop on g2 adding pressure to that square.'],
 [/Scandinavian/,'After …d5 and exd5, watch how Black recaptures. If the queen comes to d5, Nc3 can develop with tempo.'],
 [/Pirc|Modern Defense/,'White can build a broad pawn center. Watch when Black challenges it with …c5 or …e5 and which pawn becomes a target.'],
 [/King.s Gambit/,'White offers the f-pawn for speed and central control. Before developing, check for …Qh4+ on the exposed diagonal.']
];
export function cue(m,last){
 const pos=new Chess(m.before);
 if(pos.inCheck())return 'Your king is in check. Can you capture the attacker, block the line or move the king?';
 if(!last)return 'Which central squares do you want to influence? Look for a move that also frees a piece.';
 const threats=pos.board().flat().filter(p=>p&&p.color===m.color&&pos.attackers(p.square,last.color).includes(last.to));
 if(threats.length){
  const t=threats.sort((a,b)=>'kqrbnp'.indexOf(a.type)-'kqrbnp'.indexOf(b.type))[0];
  return 'The '+pieces[last.piece]+' on '+last.to+' attacks your '+pieces[t.type]+' on '+t.square+'. Defend it, move it or create a counterthreat?';
 }
 if(last.captured)return 'After the capture on '+last.to+', compare taking back immediately with developing a piece first.';
 if(m.san.startsWith('O-O'))return 'Check the route between your king and rook. Is it safe to move the king off the central files?';
 if(m.captured)return 'Which exchange could change the pawn structure? Count the recaptures before committing.';
 const squares=['e4','d4','e5','d5'].filter(s=>pos.attackers(s,last.color).includes(last.to));
 if(squares.length)return 'The '+pieces[last.piece]+' on '+last.to+' controls '+squares.join(' and ')+'. Can you challenge the center or develop with a threat?';
 return 'What changed after '+last.san+'? Check the diagonal or file it cleared, then compare your least active pieces.';
}
const ideas={
 'e4':'The e-pawn claims space, controls d5 and frees the f1 bishop and queen. Watch how Black challenges d4.',
 'd4':'The pawn controls e5 and opens the c1 bishop’s diagonal. The queen already protects d4 along the d-file.',
 'e4 c5':'Black contests d4 without mirroring e4. If White plays d4, exchanging the c-pawn can open the c-file for a rook.',
 'e4 e5':'Black stops White from taking d4 for free. Watch for Nf3 attacking the new pawn.',
 'e4 e5 Nf3':'White develops with tempo by attacking e5. Which replies defend the pawn and bring another piece into play?',
 'e4 e5 Nf3 Nc6':'The knight protects e5 and controls d4. Watch for a bishop attacking this defender from b5.',
 'e4 e5 Nf3 Nc6 Bb5':'White pressures the knight defending e5. Taking on c6 immediately may let Black recover a pawn with …Qd4.',
 'e4 e5 Nf3 Nc6 Bb5 a6':'The pawn asks the bishop to choose between trading on c6 and retreating. After Ba4, …b5 can chase it again.',
 'e4 e5 Nf3 Nc6 Bc4':'The bishop aims at f7, a pawn guarded only by the king. It also clears the last piece between White’s king and rook.',
 'd4 d5 c4':'White offers a wing pawn to draw the d5 pawn away from the center. If Black accepts, look for e4 or recovering the pawn with the bishop.',
 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6':'Black takes b5 away from White’s knights and bishop. This prepares …b5 and makes …e5 easier to play without a knight jumping to b5.'
};

export function explanation(m,line){
 const before=new Chess(m.before),after=new Chess(m.after);
 const side=m.color==='w'?'White':'Black';
 const target=['d4','e4','d5','e5'];
 const attacks=target.filter(s=>after.attackers(s,m.color).includes(m.to));
 const gains=after.board().flat().filter(p=>p&&p.color!==m.color&&p.type!=='k'&&after.attackers(p.square,m.color).includes(m.to));
 const notes=lessons(m.before,m.san,line,false);
 let why;
 if(m.san.startsWith('O-O'))why='Castling moves the king away from the center and activates the rook. Check the pawns shielding the king before advancing them.';
 else if(after.isCheckmate())why='Checkmate. The king has no safe square, capture or block.';
 else if(after.inCheck())why='Check forces a response. Look for a capture, a block or a safe king move.';
 else if(m.captured)why=side+' takes the '+pieces[m.captured]+' on '+(m.isEnPassant()?m.to[0]+m.from[1]:m.to)+'. Count the possible recaptures on '+m.to+' before trading again.';
 else if(gains.length)why='The '+pieces[m.piece]+' now attacks '+gains.map(p=>'the '+pieces[p.type]+' on '+p.square).join(' and ')+'. Check whether the target is defended or can move with tempo.';
 else if(m.piece==='p'&&target.includes(m.to))why=side+' takes central space on '+m.to+'. Look for a pawn break that could challenge it.';
 else if(attacks.length)why='From '+m.to+' the '+pieces[m.piece]+' controls '+attacks.join(' and ')+'. Watch which pieces can contest those central squares.';
 else if(before.inCheck())why='This gets the king out of check. Reassess which pieces were left loose during the escape.';
 else if(['b','n'].includes(m.piece)&&m.from[1]===(m.color==='w'?'1':'8'))why='This develops the '+pieces[m.piece]+' from its starting square. Check which pieces still stand between the king and rook.';
 else if(m.piece==='p'&&['b3','b6','g3','g6'].includes(m.to))why='The pawn clears a diagonal for a bishop. Check whether the bishop can develop behind it and influence the center.';
 else why='Compare the squares around '+m.from+' and '+m.to+'. Which defenders moved away, and what can the opponent attack now?';
 const opened=after.board().flat().filter(p=>p&&p.color===m.color&&'brq'.includes(p.type)&&p.square!==m.to);
 for(const p of opened){
  const s=target.find(t=>after.attackers(t,m.color).includes(p.square)&&!before.attackers(t,m.color).includes(p.square));
  if(s){why+=' The '+pieces[p.type]+' on '+p.square+' gains a line to '+s+'.';break}
 }
 return {why,note:notes[0],squares:attacks.concat(gains.map(p=>p.square))};
}
let query='',side='w';
const family=l=>l.name.slice(6).split(':')[0].trim();
const short=l=>l.name.split(' · ').slice(1).join(' · ');
const key=(line,i)=>line.moves.slice(0,i+1).join(' ');
const stepSet=(line,color)=>line.moves.flatMap((_,i)=>i%2===(color==='w'?0:1)?[{line,i}]:[]);
export function pool(lines,color,learned,type){
 const out=new Map();
 for(const line of lines)for(const t of stepSet(line,color)){
  const id=key(line,t.i);
  if(out.has(id)||(type==='learned'&&!learned.has(id))||(type==='new'&&learned.has(id)))continue;
  out.set(id,t);
 }
 const a=[...out.values()];
 for(let j=a.length-1;j>0;j--){
  const n=Math.floor(Math.random()*(j+1));[a[j],a[n]]=[a[n],a[j]];
 }
 return a;
}
export function advance(queue,assisted){
 const [card,...rest]=queue;
 if(assisted)rest.push(card);
 return rest;
}
const moveCache=new Map();
function history(line){
 if(!moveCache.has(line.path)){
  if(moveCache.size>=40)moveCache.delete(moveCache.keys().next().value);
  const c=new Chess();moveCache.set(line.path,line.moves.map(s=>c.move(s)));
 }
 return moveCache.get(line.path);
}
function brief(line,i){
 const m=history(line)[i];
 if(line.focus===i)return line.goal;
 if(line.focus&&i===line.moves.length-1)return line.why;
 const written=line.notes?.[i-line.moves.length+line.notes.length];
 if(written)return written;
 const note=ideas[key(line,i)]||explanation(m,line.moves.slice(i)).why;
 return note.split(/(?<=[.!?])\s/)[0];
}
const featured=['Ruy Lopez','Italian Game','Sicilian Defense','London System','Caro-Kann Defense','French Defense','English Opening','Queen’s Gambit'];
const searchIndex=catalog.map(l=>({l,name:clean(l.name),san:clean(l.path)}));
const popular=featured.map(n=>searchIndex.find(x=>x.name.slice(4)===clean(n)||x.name.endsWith(' '+clean(n)))?.l).filter(Boolean);
export function trainer(view,{esc,save,progress,back,games=[],read,ratings}){
 let path='';
 try{path=decodeURIComponent(location.hash.slice('#openings/'.length))}catch{}
 if(/^lesson-(italian|caro|spanish|sicilian)-[12]$/.test(path))path+='-full';
 const course=courses.find(c=>(c.id==='italian'&&/^unit-[0-6]$/.test(path))||path==='course-'+c.id||c.chapters.some(l=>path==='lesson-'+l.id));
 const chapter=course?.chapters.find(l=>path==='lesson-'+l.id);
 const current=chapter||course?.chapters[0]||catalog.find(l=>l.path===path);
 const learned=new Set(progress._moves||[]);
 const recent=catalog.filter(l=>progress[l.path]).sort((a,b)=>progress[b.path].time-progress[a.path].time);
 const $=s=>view.querySelector(s);
 let round=0,board,queue,phase,assisted,errors,total,practice,activeLine;
 const familyLines=current?catalog.filter(l=>family(l)===family(current)):[];
 const related=current?[...new Set([...catalog.filter(l=>l.path.startsWith(path+' ')),...familyLines,...catalog.filter(l=>l.moves[0]===current.moves[0])])].filter(l=>l!==current):[];
 view.innerHTML='<section class="busy academy"></section>';
 const root=$('.academy');
 function screen(html){
  round++;
  root.innerHTML=html;
  window.scrollTo(0,0);
 }
 function later(ms,fn){
  const ticket=round;
  setTimeout(()=>{if(root.isConnected&&ticket===round)fn()},ms);
 }
 function head(title,exit=false){
  return `<div class="labTop">${exit?'<button class="link" id="exit">‹ Back</button>':current?'<a href="#openings">‹ Openings</a>':'<a href="#home">‹ Home</a>'}<strong>${esc(title)}</strong>${back?'<a href="#game">Game ↗</a>':'<span></span>'}</div>`;
 }
 function icon(i){return ['♞','♝','♜','♛'][i%4]}
 function tiles(lines,start=0){
  const subset=lines.slice(start,start+4);
  $('#results').innerHTML=`<div class="squareGrid">${subset.map((l,i)=>{
    const count=l.moves.filter((_,j)=>learned.has(key(l,j))).length;
    return `<a class="square" href="${link(l)}"><span>${l.name.slice(0,3)} · ${count?count+'/'+l.moves.length+' learned':Math.ceil(l.moves.length/2)+' moves'}</span><i>${icon(i)}</i><b>${esc(short(l))}</b></a>`
  }).join('')}</div>${!subset.length?'<p>No lines found. Try a name or ECO code.</p>':''}
   ${lines.length>4?`<div class="pager"><button class="link" id="prev" ${start?'':'disabled'}>‹ Prev</button>${1+start/4} / ${Math.ceil(lines.length/4)}<button class="link" id="next" ${start+4>=lines.length?'disabled':''}>Next ›</button></div>`:''}`;
  if($('#prev')){
   $('#prev').onclick=()=>tiles(lines,start-4);
   $('#next').onclick=()=>tiles(lines,start+4);
  }
 }
 let personal=[];
 const records=progress._courses||{};
 const completed=c=>c.chapters.filter(l=>records[l.id]).length;
 const due=c=>c.chapters.filter(l=>records[l.id]?.due<=Date.now()).sort((a,b)=>records[a.id].due-records[b.id].due);
 const courseLink=c=>'#openings/course-'+c.id;
 const chapterLink=l=>'#openings/lesson-'+l.id;
 const library=()=>{
  const order=courses.slice().sort((a,b)=>Number(!!due(b).length)-Number(!!due(a).length)||
   Math.max(0,...b.chapters.map(x=>records[x.id]?.at||0))-Math.max(0,...a.chapters.map(x=>records[x.id]?.at||0)));
  $('#results').innerHTML='<div class="squareGrid courses">'+order.map((c,i)=>
   `<a class="square" href="${courseLink(c)}"><span>${c.side==='w'?'White':'Black'} · ${due(c).length?due(c).length+' due':completed(c)+'/'+c.chapters.length}</span><i>${icon(i)}</i><b>${esc(c.name)}</b></a>`).join('')+'</div><button class="link" id="browseBook">Browse all openings →</button>';
  $('#browseBook').onclick=()=>tiles([...new Set([...recent.slice(0,2),...popular,...catalog])]);
 };
 let missed;
 const studied=()=>course.chapters.filter(l=>records[l.id]);
 function mix(){
  const cards=studied().map(line=>({line,i:line.moves.length-1}));
  for(let j=cards.length-1;j>0;j--){
   const n=Math.floor(Math.random()*(j+1));[cards[j],cards[n]]=[cards[n],cards[j]];
  }
  missed=new Set();
  begin('Recognize',cards);
 }
 function mixResult(){
  screen(head('Mixed review',true)+`<h1>${total-missed.size} / ${total} on the first try</h1>
    <p class="soft">${missed.size?'You replayed every miss.':'All positions recognized.'}</p>
    <div class="path23">${studied().map(l=>`<a href="${chapterLink(l)}"><b>${missed.has(l.id)?'↻':'✓'}</b><span>${esc(l.title)}<small>${esc(l.moves.slice(-2).join(' → '))}</small></span>›</a>`).join('')}</div>
    <button class="btn main" id="againMix">Shuffle again</button>`);
  $('#exit').onclick=roadmap;
  $('#againMix').onclick=mix;
 }

 function route(title,subtitle,steps){
  screen(head(side==='w'?'Play White':'Play Black')+`
   <div class="walk">
    <header><h1>${esc(title)}</h1><p>${esc(subtitle)}</p></header>
    <div class="trail24">${steps.map(({href,id,done,active,title,note,disabled},i)=>{
     const tag=href?'a':'button';
     return `<${tag} ${href?'href="'+href+'"':'type="button"'} ${id?'id="'+id+'"':''} ${disabled?'disabled':''} class="stop24 ${active?'here':''} ${done?'passed':''}" ${active?'aria-current="step"':''}>
      ${i+1<steps.length?'<svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M 0 0 C 0 58 100 42 100 100"/></svg>':''}
      <span class="stone">${active?'':done?'✓':i===3?'⚑':i+1}</span>
      <span class="stopText"><b>${esc(title)}</b><small>${esc(note)}</small></span>
     </${tag}>`;
    }).join('')}</div>
   </div>`);
 }
 function italianMap(){
  const playable=course.chapters.slice(1);
  const ready=playable.filter(l=>records[l.id]);
  const stats=frequency(playable,personal);
  const ranked=playable.filter(l=>!records[l.id]&&stats.has(l.id))
    .sort((a,b)=>stats.get(b.id).score-stats.get(a.id).score);
  const first=course.chapters.slice(0,3).find(l=>!records[l.id]);
  const target=due(course)[0]||first||ranked[0]||course.chapters.find(l=>!records[l.id]);
  const group=units.find((u,i)=>path==='unit-'+i);
  if(group){
   const set=course.chapters.filter(l=>l.group===group[0]);
   const active=set.find(l=>!records[l.id])||set.find(l=>records[l.id].due<=Date.now());
   const steps=set.map(l=>({href:chapterLink(l),title:l.title,done:!!records[l.id],active:active===l,
    note:stepSet(l,'w').length+' moves'+(stats.has(l.id)?' · Similar to '+stats.get(l.id).count+' games':'')}));
   route(group[0],'Italian Game',steps);
   $('.labTop a').href=courseLink(course);$('.labTop a').textContent='‹ Italian';
   return;
  }
  const total=completed(course);
  screen(head('Italian Game')+`<div class="itMap"><div class="heading"><strong>White repertoire</strong><small>${total} / ${course.chapters.length}</small></div>
   <progress max="${course.chapters.length}" value="${total}"></progress>
   ${target?`<a class="courseLead" href="${chapterLink(target)}"><small>${records[target.id]?'Review due':!total?'Start here':!first&&stats.has(target.id)?'From your games':'Continue'} · ${esc(target.group)}</small><strong>${esc(target.title)} →</strong></a>`:''}
   <div class="itModes"><button class="btn" id="spar">Play vs Black</button><button class="btn" id="exam">Skill check</button></div>
   <div class="itUnits">${units.map(([title],i)=>{
    const set=course.chapters.filter(l=>l.group===title),n=set.filter(l=>records[l.id]).length;
    return `<a href="#openings/unit-${i}"><b>${n===set.length?'✓':i+1}</b><span>${esc(title)}</span><small>${n}/${set.length} ›</small></a>`;
   }).join('')}</div>
   ${completed(course)>=2?'<button class="link" id="mixCourse">Mix learned positions</button>':''}
   <p class="small soft" id="personal"></p></div>`);
  if($('#mixCourse'))$('#mixCourse').onclick=mix;
  $('#personal').textContent=personal.length?personal.length+' Italian games as White · '+personal.filter(x=>x.near).length+' within 200 rating points.':'No matching games yet. Practice uses the course lines.';
  $('#spar').onclick=()=>{
   screen(head('Play as White',true)+`<h1>Read Black’s reply</h1><p>Start from move one. Black chooses a course reply after each move. Any continuation in the selected repertoire counts.</p>
    <div class="squareGrid">${action('only','♞','Learned',ready.length+' lines',!ready.length)}${action('any','♜','All lines',playable.length+' lines')}</div>
    <p class="soft small">Black favors replies from your games and positions you missed. The variation stays hidden.</p>`);
   $('#exit').onclick=italianMap;
   $('#only').onclick=()=>blind(ready,false);
   $('#any').onclick=()=>blind(playable,false);
  };
  $('#exam').onclick=()=>{
   screen(head('Skill check',true)+`<h1>Five decisions</h1><p>Play White in five positions across the Italian. One attempt each. Any move in this course counts.</p>
    <button class="btn main" id="takeExam">Start check</button><p class="soft">${progress._exam?'Last result · '+Number(progress._exam.score)+'/5':''}</p>`);
   $('#exit').onclick=italianMap;
   $('#takeExam').onclick=()=>blind(playable,true);
  };
 }
 function blind(lines,test){
  queue=[];phase="Blind";
  const cards=test?examCards(lines):[];
  const errors={...progress._italianErrors};
  let prefix=[],assisted=false,attempts=[],pos;
  screen(head(test?'Skill check':'Play as White',true)+'<div id="caption"></div><div id="stage"></div><div id="bubble" role="status"></div><div id="buttons"></div>');
  $('#exit').onclick=italianMap;
  board=new Board($('#stage'),{orientation:'w'});board.updateBalance=()=>{};
  function nextPosition(){
   if(test){
    const t=cards[attempts.length];
    if(!t)return end();
    prefix=t.line.moves.slice(0,t.i);
   }
   assisted=false;
   pos=new Chess();let last;
   for(const san of prefix)last=pos.move(san);
   const options=choices(lines,prefix);
   if(!options.length)return end();
   $('#caption').textContent=test?'Position '+(attempts.length+1)+' of 5':'White to move';
   board.onMove=play;
   const marks=last?{[last.from]:'last',[last.to]:'last'}:{};
   board.show(pos.fen(),{marks});
   say(last?'After '+last.san:'Your move',test?'Find a course move.':'Choose your continuation.');
   $('#buttons').replaceChildren();
   if(!test){
    $('#buttons').innerHTML='<button id="help" class="link">Show a move</button>';
    $('#help').onclick=()=>{
     assisted=true;
     const m=new Chess(pos.fen()).move(options[0]);
     board.show(pos.fen(),{marks,arrows:[{uci:m.from+m.to,tone:'good'}]});
     say(m.san,'Try this continuation.');
    };
   }
   function play(mv){
    const ok=options.includes(mv.san),id=prefix.join(' ');
    const line=lines.find(l=>prefix.every((s,i)=>s===l.moves[i])&&(!ok||l.moves[prefix.length]===mv.san));
    if(!test&&!ok){
     assisted=true;say(mv.san,'Outside this repertoire. Try another move.');return;
    }
    const clean=ok&&!assisted;
    errors[id]=Math.max(0,(errors[id]||0)+(clean?-1:2));
    save('_italianErrors',errors);
    attempts.push({line,clean,index:prefix.length,move:mv.san,expected:options});
    board.onMove=null;$('#buttons').replaceChildren();
    if(test){nextPosition();return}
    const m=pos.move(mv.san);
    board.show(pos.fen(),{marks:{[m.from]:'last',[m.to]:'last'}});
    say(m.san,brief(line,prefix.length));prefix.push(m.san);
    later(1000,()=>{
     const san=blackReply(lines,prefix,personal,errors);
     if(!san)return end();
     const replyLine=lines.find(l=>[...prefix,san].every((s,i)=>s===l.moves[i]));
     prefix.push(san);
     reply(replyLine,prefix.length-1,nextPosition);
    });
   }
  }
  function end(){
   const score=attempts.filter(a=>a.clean).length;
   if(test)save('_exam',{time:Date.now(),score});
   const last=attempts.at(-1),misses=attempts.filter(a=>!a.clean);
   screen(head(test?'Skill check':'Line complete',true)+`<h1>${score} / ${attempts.length} unaided</h1>
    ${test?'':`<h2>${esc(last.line.title)}</h2><p>${esc(last.line.why)}</p>`}
    ${misses.length?'<p>Review these decisions</p>':'<p>Every move matched the repertoire.</p>'}
    <div class="path23">${(test?attempts:misses).map(a=>`<a href="${chapterLink(a.line)}"><b>${a.clean?'✓':'↻'}</b><span>${esc(a.line.title)}<small>${esc(label(a.index,a.move))}${a.clean?'':' · Try '+esc(a.expected.join(' or '))}</small></span>›</a>`).join('')}</div>
    <button class="btn main" id="again">Play again</button>`);
   $('#exit').onclick=italianMap;$('#again').onclick=()=>blind(lines,test);
  }
  nextPosition();
 }
 function roadmap(){
  if(course.id==='italian')return italianMap();

  const target=course.chapters.find(l=>!records[l.id])||due(course)[0];
  const steps=course.chapters.map((l,i)=>{
   const done=!!records[l.id],active=target===l;
   const prefix=done?(records[l.id].due<=Date.now()?'Review now':'Completed'):active?(i?'Continue':'Start here'):i?'Variation':'Introduction';
   return {href:chapterLink(l),title:l.title,done,active,note:prefix+' · '+stepSet(l,side).length+' moves'};
  });
  const locked=completed(course)<2;
  steps.push({id:'mixCourse',title:'Mix the positions',note:locked?'Finish two lessons to unlock':'Recognize the line from the board',disabled:locked,active:!target});
  route(course.name,course.goal,steps);
  $('#mixCourse').onclick=mix;
 }
 function startCourse(){
  if(!chapter)return roadmap();
  const cards=stepSet(chapter,side);
  const prior=course.chapters.filter(l=>l!==chapter&&records[l.id]);
  const fresh=cards.filter(t=>!prior.some(l=>key(l,t.i)===key(chapter,t.i)));
  const lessonCards=fresh.length?fresh:cards;
  if(records[chapter.id])return drill();
  begin('Learn',lessonCards);
 }
 function checkPlan(){
  const final=history(chapter).at(-1);
  screen(head('Check the idea',true)+`<div id="stage"></div><div id="bubble" role="status">${esc(chapter.question)}</div><div id="quiz"></div>`);
  $('#exit').onclick=hub;
  board=new Board($('#stage'),{orientation:side});board.updateBalance=()=>{};
  board.show(final.before);
  const choices=[chapter.right,chapter.wrong];
  if(Math.random()<.5)choices.reverse();
  for(const answer of choices){
   const b=document.createElement('button');b.className='btn';b.textContent=answer;
   $('#quiz').append(b);
   b.onclick=()=>{
    if(answer!==chapter.right){b.disabled=true;return say('Try again',cue(final,history(chapter).at(-2)))}
    board.show(final.before,{arrows:[{uci:final.from+final.to,tone:'good'}]});
    say('Exactly.',chapter.why);
    $('#quiz').innerHTML='<button class="btn main" id="drill">Drill from the start →</button>';
    $('#drill').onclick=drill;
   };
  }
 }
 function drill(){
  missed=new Set();
  begin('Line drill',stepSet(chapter,side));
 }
 function report(){
  const next=course.chapters.find(l=>l!==chapter&&!records[l.id]);
  const perfect=total-missed.size;
  const entry=schedule(records[chapter.id],!missed.size);
  records[chapter.id]=entry;
  save('_courses',{...records});
  const wait=entry.level?['','tomorrow','in 3 days','in 7 days','in 14 days'][entry.level]:'in 10 minutes';
  screen(head('Chapter complete',true)+`<h1>${esc(chapter.title)}</h1>
    <div class="courseLead"><small>First try · No clues</small><strong>${perfect} of ${total} moves</strong>
    <div class="pips">${stepSet(chapter,side).map(t=>'<span class="'+(missed.has(t.i)?'retried':'')+'">'+esc(label(t.i,chapter.moves[t.i]))+'</span>').join('')}</div></div>
    <p>${missed.size?'Gold moves needed help. You got them on retry.':'Every move recalled.'} Review ${wait}.</p>
    <p class="soft">${esc(chapter.why)}</p>
    <a class="btn main" href="${next?chapterLink(next):courseLink(course)}">${next?'Next · '+esc(next.title):'Course overview'} →</a>
    <button class="link" id="redo">Repeat drill</button>`);
  $('#exit').onclick=()=>location.hash=courseLink(course);
  $('#redo').onclick=drill;
  $('#redo').insertAdjacentHTML('afterend','<button class="link" id="studyAgain">Relearn</button>');
  $('#studyAgain').onclick=()=>begin('Learn',stepSet(chapter,side));
 }
 if(course){
  side=course.side;
  if(course.id==='italian'&&!chapter&&games.length){
   screen('<p role="status">Checking your Italian games…</p>');
   sampleGames(games,read,ratings).then(rows=>{if(root.isConnected){personal=rows;startCourse()}});
   return;
  }
  return startCourse();
 }
 if(!current){
  screen(head('Opening trainer')+`<input type="search" aria-label="Find an opening" placeholder="Search openings, moves or ECO" value=""><div id="results"></div>`);
  const field=$('input');
  query='';
  const list=()=>{
   query=field.value;
   const q=clean(query),moves=clean(query.replace(/\d+\.+/g,' ')),terms=q.split(' ');
   if(!q)return library();
   tiles(searchIndex.filter(x=>terms.every(t=>x.name.includes(t))||x.san.startsWith(moves||q)).map(x=>x.l));
  };
  field.oninput=list;list();return;
 }
 if(current.moves.length<2)side='w';
 function action(id,glyph,title,sub='',disabled=false){
  return `<button id="${id}" class="square" ${disabled?'disabled':''}><i>${glyph}</i><b>${esc(title)}</b><span>${esc(sub)}</span></button>`;
 }
 function hub(){
  if(course){location.hash=chapter?.group?'#openings/unit-'+units.findIndex(u=>u[0]===chapter.group):courseLink(course);return}

  const variants=related.filter(l=>l.path.startsWith(path+' ')&&l.moves.length>=13);
  const continuation=variants.find(l=>stepSet(l,side).some(t=>!learned.has(key(l,t.i))))||variants[0];
  const extended=current.moves.length<9&&continuation;
  const studyLine=extended||current;
  const cards=stepSet(studyLine,side);
  const done=cards.every(t=>learned.has(key(studyLine,t.i)));
  const courseMatch=courses.find(c=>short(current).startsWith(c.name));
  const steps=[
   {id:'study',title:done?'Revisit the line':extended?'Learn a main line':'Learn the line',note:(extended?short(extended).split(': ').at(-1)+' · ':'')+cards.length+' moves',active:!done,done},
   {id:'recall',title:'Play from memory',note:'Recall all '+cards.length+' moves',active:done},
   continuation&&!extended?{href:link(continuation),title:'Go deeper',note:short(continuation).split(': ').at(-1)+' · '+stepSet(continuation,side).length+' moves'}:
   {id:'lines',title:'Explore variations',note:'See other replies'},
   {id:'shuffle',title:'Mix the positions',note:'Practice across the opening'}
  ];
  route(short(current),current.name.slice(0,3),steps);
  $('.labTop strong').innerHTML=`<button class="link" id="switchSide" ${current.moves.length===1?'disabled':''}>${side==='w'?'White':'Black'} ⇄</button>`;
  $('.walk header p').textContent=current.name.slice(0,3);
  $('.walk').insertAdjacentHTML('beforeend',`<details class="plan"><summary>Opening plan</summary><p>${esc(themes.find(([re])=>re.test(current.name))?.[1]||'Watch which central pawn exchanges open a file toward the king.')}</p>${esc(current.moves.map((s,i)=>i%2?s:label(i,s)).join(' '))}${extended?'<button class="link" id="exact">Practice just these moves</button>':''}</details>`);
  if($('#exact'))$('#exact').onclick=()=>begin('Recall',stepSet(current,side));
  $('#switchSide').onclick=()=>{side=side==='w'?'b':'w';hub()};
  if(continuation&&!extended) $('.walk').insertAdjacentHTML('beforeend','<button class="link" id="lines">All variations</button>');
  if(courseMatch)$('.walk').insertAdjacentHTML('beforeend','<a class="link" href="'+courseLink(courseMatch)+'">Guided course →</a>');
  $('#study').onclick=()=>{practice=cards;begin('Learn',cards)};
  $('#recall').onclick=()=>begin('Recall',cards);
  $('#shuffle').onclick=shuffle;
  $('#lines').onclick=lines;
 }
 function lines(){
  screen(head('Variations',true)+'<div id="results"></div>');
  $('#exit').onclick=hub;tiles(related);
 }
 function shuffle(){
  screen(head('Shuffle',true)+`<h1>${esc(family(current))}</h1><p class="soft">Up to 8 positions · ${side==='w'?'White':'Black'}</p><div class="squareGrid"></div>`);
  $('#exit').onclick=hub;
  for(const [type,title,glyph] of [['learned','Learned','✓'],['new','New','✧'],['all','Mixed','⤨']]){
   const batch=pool(familyLines,side,learned,type);
   $('.squareGrid').insertAdjacentHTML('beforeend',action(type,glyph,title,batch.length+' moves',!batch.length));
   $('#'+type).onclick=()=>{begin('Shuffle',batch.slice(0,8))};
  }
 }
 function begin(mode,cards){
  activeLine=cards[0].line;
  phase=mode;queue=cards.slice();total=queue.length;errors=0;
  screen(head(mode,true)+`<div id="caption"></div><progress max="${total}" value="0"></progress><div id="stage"></div><div id="bubble" role="status" aria-live="polite"></div><div id="buttons"></div>`);
  $('#exit').onclick=phase==='Recognize'?roadmap:hub;
  if(phase==='Learn'&&chapter&&!back){
   $('.labTop span').innerHTML='<button class="link" id="goal">Goal</button>';
   $('#goal').onclick=()=>say('Plan',chapter.goal);
  }
  board=new Board($('#stage'),{orientation:side});
  board.updateBalance=()=>{};
  if(side==='b'&&phase!=='Shuffle'&&phase!=='Recognize'&&queue[0].i===1){
   const line=queue[0].line;
   board.show(history(line)[0].before);
   say('White to move','Watch the first move.');
   later(1000,()=>reply(line,0,ask));
  }else ask();
 }
 function say(title,note){
  $('#bubble').innerHTML='<strong>'+esc(title)+'</strong> '+esc(note);
  $('#bubble').getAnimations?.().forEach(a=>a.cancel());
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)$('#bubble').animate([{opacity:.45,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:200});
 }
 function ask(){
  if(!queue.length)return finish();
  assisted=false;
  const {line,i}=queue[0],moves=history(line),m=moves[i],last=moves[i-1];
  $('#caption').textContent=phase==='Recognize'?'Find the response':course&&phase==='Line drill'?'Recall · '+(total-queue.length+1)+' / '+total:short(line);
  $('progress').value=total-queue.length;
  board.onMove=attempt;
  const show=hint=>board.show(m.before,{marks:last?{[last.from]:'last',[last.to]:'last'}:{},arrows:hint?[{uci:m.from+m.to,tone:'good'}]:[]});
  show(phase==='Learn');
  const hint=()=>{show(true);say(label(i,m.san),brief(line,i))};
  if(phase==='Learn')say(label(i,m.san),brief(line,i));
  else say(side==='w'?'White to play':'Black to play',last?'After '+last.san+' · '+queue.length+' left':'Find the first move.');
  $('#buttons').innerHTML=phase==='Learn'?'<button class="link" id="why">Why?</button><button class="btn main" id="play">Play '+esc(m.san)+' →</button>':'<button class="link" id="cue">Clue</button><button class="btn" id="hint">Show move</button>';
  if(phase==='Learn'){
   $('#why').onclick=()=>say(m.san,explanation(m,line.moves.slice(i)).note?.text||cue(m,last));
   $('#play').onclick=()=>attempt(m);
  }else{
   $('#hint').onclick=()=>{assisted=true;hint()};
   $('#cue').onclick=()=>{if(course)assisted=true;say('Look for',cue(m,last))};
  }
  function attempt(mv){
   if(mv.san!==m.san){
    assisted=true;errors++;
    const test=new Chess(m.before).move(mv.san);
    say(mv.san,bookMove(test)?'Another book move. Try this variation again.':'Try again. '+cue(m,last));
    return;
   }
   board.onMove=null;$('#buttons').replaceChildren();
   board.show(m.after,{marks:{[m.from]:'last',[m.to]:'last'}});
   const repeat=phase!=='Learn'&&assisted;
   say(m.san,repeat?'We’ll retry this move. '+brief(line,i):brief(line,i));
   if(course&&repeat)missed.add(phase==='Recognize'?line.id:i);
   queue=advance(queue,repeat);
   $('progress').value=total-queue.length;
   if(phase!=='Learn'&&!repeat){
    learned.add(key(line,i));
    save('_moves',[...learned]);
   }
   const next=queue[0];
   const follow=moves[i+1]&&phase!=='Recognize'&&phase!=='Shuffle'&&(!next||next.i===i+2||phase==='Learn'||repeat);
   later(1000,()=>follow?reply(line,i+1,ask):ask());
  }
 }
 function reply(line,i,done){
  const m=history(line)[i];
  board.onMove=null;
  board.show(m.after,{marks:{[m.from]:'last',[m.to]:'last'}});
  say(m.san,brief(line,i));
  const next=document.createElement('button');
  next.className='btn main';
  next.id='nextMove';
  next.textContent=phase==='Blind'||queue.length?'Next move →':phase==='Learn'?(course?'Check the idea →':'Start practice →'):'See results →';
  next.style.flex='1';
  next.onclick=()=>{next.disabled=true;done()};
  $('#buttons').replaceChildren(next);
 }
 function finish(){
  if(phase==='Recognize')return mixResult();
  if(course)return phase==='Learn'?checkPlan():report();
  if(phase==='Learn')return begin('Practice',practice);

  if(phase!=='Shuffle')save(activeLine.path,{time:Date.now(),mode:side,result:'Recalled'});
  const next=related.find(l=>l.path.startsWith(path+' ')&&l.moves.length>=13&&stepSet(l,side).some(t=>!learned.has(key(l,t.i))))||related.find(l=>family(l)===family(current)&&l.moves.length>(side==='b'?1:0)&&stepSet(l,side).some(t=>!learned.has(key(l,t.i))));
  screen(head('Complete',true)+`<h1>${total} / ${total} recalled</h1><p class="soft">${errors?'All misses cleared.':'Round complete.'}</p>
    <div class="squareGrid">${action('forward','→',phase==='Shuffle'?'Shuffle again':next?'New line':'Explore lines',phase==='Shuffle'?'Choose a pool':next?short(next):'Choose a variation')}
    ${action('repeat','↻','Recall again','This line')}${action('mix','⤨','Shuffle','Whole opening')}${action('browse','⑂','Variations')}</div>`);
  $('#exit').onclick=hub;
  $('#forward').onclick=()=>{if(phase==='Shuffle')shuffle();else if(next)location.hash=link(next);else lines()};
  $('#repeat').onclick=()=>begin('Recall',stepSet(phase==='Shuffle'?current:activeLine,side));
  $('#mix').onclick=shuffle;$('#browse').onclick=lines;
 }
 hub();
}
