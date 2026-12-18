import {catalog,bookMove} from './book.js?v=20';
import {Chess} from './lib/chess.js';
import {Board} from './board.js';
import {lessons} from './lessons.js?v=20';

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
let query='';
export function trainer(view,{esc,save,progress,back}){
 const $=s=>view.querySelector(s);
 let path='';
 try{path=decodeURIComponent(location.hash.slice('#openings/'.length))}catch{}
 const current=catalog.find(l=>l.path===path);
 const row=l=>`<a class="lineCard" href="${link(l)}"><strong>${esc(l.name)}</strong><small>${progress[l.path]?esc(progress[l.path].result)+' · ':''}${esc(l.moves.slice(0,10).join(' '))}${l.moves.length>10?' …':''}</small></a>`;
 view.innerHTML=`<section class="busy openingLab"><div class="heading"><a href="${current?'#openings':'#home'}">‹ ${current?'All openings':'Home'}</a>${back?'<a href="#game">Return to game</a>':''}</div><div id="lab"></div></section>`;
 const lab=$('#lab');
 if(!current){
  lab.innerHTML=`<h1>Opening trainer</h1><input type="search" aria-label="Search openings" placeholder="Name, ECO code or moves" value="${esc(query)}"><div id="found"></div>`;
  const search=$('input');
  const favorites=['Ruy Lopez','Italian Game','Sicilian Defense','French Defense','London System','Caro-Kann Defense','Queen’s Gambit','English Opening'];
  const index=catalog.map(l=>[l,clean(l.name),clean(l.path)]);
  function list(start=0){
   const q=clean(query),notation=clean(query.replace(/\d+\.+/g,' ')),terms=q.split(' ');
   const recent=catalog.filter(l=>progress[l.path]).sort((a,b)=>progress[b.path].time-progress[a.path].time).slice(0,3);
   const matches=q?index.filter(([l,n,m])=>terms.every(t=>n.includes(t))||m.startsWith(notation||q)).map(([l])=>l):
    [...new Set([...recent,...favorites.map(n=>index.find(([,s])=>s.slice(4)===clean(n)||s.endsWith(' '+clean(n)))?.[0]).filter(Boolean),...catalog])];
   $('#found').innerHTML=`<p class="small soft" role="status">${!catalog.length?'Opening data unavailable. Reload when online.':!matches.length?'No match. Try B90 or Sicilian.':q?matches.length+' lines':start?'Browse all lines':recent.length?'Recently studied and popular lines':'Popular lines'}</p>
    ${matches.slice(start,start+7).map(row).join('')}
    ${matches.length>7?`<div class="pager"><button class="link" id="earlier" ${!start?'disabled':''}>Previous</button>${1+start/7} / ${Math.ceil(matches.length/7)}<button class="link" id="later" ${start+7>=matches.length?'disabled':''}>Next</button></div>`:''}`;
   if($('#later'))for(const [id,d] of [['#later',7],['#earlier',-7]])$(id).onclick=()=>{list(start+d);view.scrollIntoView()};
  }
  search.oninput=()=>{query=search.value;list()};list();return;
 }
 const c=new Chess(),moves=current.moves.map(s=>c.move(s));
 const plan=themes.find(([r])=>r.test(current.name))?.[1]||'Compare control of d4, e4, d5 and e5. Watch for the first pawn exchange that opens a file or diagonal toward a king.';
 const other=catalog.filter(l=>l!==current&&l.path.startsWith(path+' '));
 const related=catalog.map(l=>{let i=0;while(i<moves.length&&l.moves[i]===current.moves[i])i++;return {l,i}}).filter(x=>x.i&&x.i<moves.length&&x.l.moves[x.i]).sort((a,b)=>b.i-a.i);
 const forks=[...new Map(related.map(x=>[x.i+' '+x.l.moves[x.i],x]).reverse()).values()].sort((a,b)=>b.i-a.i).slice(0,6);
 lab.innerHTML=`<h1>${esc(current.name)}</h1>
 <div class="switcher"><button data-mode="learn">Learn</button><button data-mode="w">Play White</button><button data-mode="b" ${moves.length<2?'disabled':''}>Play Black</button></div>
 <div id="lineBoard"></div><div id="step"></div>
 <details class="fold" id="variations"><summary>Variations & continuations</summary><div id="moreLines"></div></details>
 <details class="fold"><summary>Opening plan</summary><p>${esc(plan)}</p></details>`;
 const board=new Board($('#lineBoard'),{orientation:'w'});
 board.updateBalance=()=>{};
 let mode='learn',i=0,hint=false,misses=0,assisted=false;
 function variations(n=5){
  $('#moreLines').innerHTML=other.slice(0,n).map(row).join('')+(other.length>n?'<button class="link" id="more">More continuations</button>':'')+
   forks.map(({l,i})=>'<small>Instead of '+esc(label(i,current.moves[i]))+' try '+esc(l.moves[i])+'</small>'+row(l)).join('')+
   (!other.length&&!forks.length?'<p>Search for another starting move.</p>':'');
  if($('#more'))$('#more').onclick=()=>variations(n+5);
 }
 variations();
 function reset(next){
  mode=next;board.orientation=mode==='b'?'b':'w';i=mode==='b'?1:0;
  hint=assisted=false;misses=0;draw();
 }
 for(const btn of lab.querySelectorAll('[data-mode]'))btn.onclick=()=>reset(btn.dataset.mode);
 function draw(){
  for(const btn of lab.querySelectorAll('[data-mode]'))btn.setAttribute('aria-pressed',String(btn.dataset.mode===mode));
  const learn=mode==='learn',m=moves[i],last=moves[i-1],step=$('#step');
  const finished=!m;
  const info=m&&explanation(m,current.moves.slice(i));
  const marks=last?{[last.from]:'last',[last.to]:'last'}:{};
  if(m&&(learn||hint))for(const sq of info.squares)marks[sq]='good';
  board.onMove=finished?null:attempt;
  board.show(m?.before||last.after,{marks,arrows:m&&(learn||hint)?[{uci:m.from+m.to,tone:'good'}]:[]});
  if(finished){
   const result=learn?'Line complete':misses?misses+(misses===1?' retry':' retries'):assisted?'Completed with hints':'Perfect recall';
   step.innerHTML=`<h2>${result}</h2><p>${esc(plan)}</p><div class="row"><button class="btn main" id="again">${learn?'Practice White':'Try again'}</button><button class="btn" id="branch">Explore lines</button></div>`;
   $('#again').onclick=()=>reset(learn?'w':mode);
   $('#branch').onclick=()=>{$('#variations').open=true;$('#variations').scrollIntoView()};
   save(path,{time:Date.now(),result,mode});return;
  }
  step.innerHTML=`<div class="heading"><strong>${learn||hint?esc(label(i,m.san)):mode==='w'?'White to move':'Black to move'}</strong><small>${last?'After '+esc(last.san)+' · ':''}${i+1} / ${moves.length}</small></div>
    <div role="status" id="cue">${learn||hint?esc(ideas[current.moves.slice(0,i+1).join(' ')]||info.why):esc(cue(m,last))}</div>
    <div class="row">${learn?`<button class="btn" id="prev" ${i?'':'disabled'}>Previous</button><button class="btn main" id="next">Play ${esc(m.san)} →</button>`:'<button class="btn" id="hint">Show hint</button><button class="btn" id="restart">Restart</button>'}</div>
    ${learn&&info.note?`<details class="fold"><summary>${esc(info.note.title)}</summary><p>${esc(info.note.text)}</p></details>`:''}
    ${learn?`<details class="fold"><summary>Full line</summary>${moves.map((x,j)=>'<button class="link" data-at="'+j+'">'+esc(label(j,x.san))+'</button>').join('')}</details>`:''}`;
  if(learn){
   $('#prev').onclick=()=>{i--;draw()};
   $('#next').onclick=()=>{i++;draw()};
   for(const b of step.querySelectorAll('[data-at]'))b.onclick=()=>{i=Number(b.dataset.at);draw()};
  }else{
   $('#hint').onclick=()=>{hint=assisted=true;draw()};
   $('#restart').onclick=()=>reset(mode);
  }
  function attempt(mv){
   if(mv.san!==m.san){
    misses++;
    const test=new Chess(m.before).move(mv.san);
    const prefix=[...current.moves.slice(0,i),mv.san].join(' ');
    const alt=catalog.find(l=>l.path===prefix||l.path.startsWith(prefix+' '));
    $('#cue').innerHTML=esc(mv.san)+(bookMove(test)?' is another book move.':' is outside this line.')+' Try again.'+(alt?' <a href="'+link(alt)+'">Study '+esc(alt.name)+'</a>':'');
    return;
   }
   i++;hint=false;
   if(!learn&&moves[i]&&moves[i].color!==mode)i++;
   draw();
  }
 }
 reset('learn');
}
