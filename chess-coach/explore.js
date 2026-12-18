import {bookMove,trainerLink} from './book.js?v=20';
const symbols={Book:'📖',Blunder:'??',Miss:'×',Mistake:'?',Good:'✓',Best:'★',Brilliant:'!!'};
export function stamp(mark,compact=false){
 const name=mark?.label;
 if(!Object.hasOwn(symbols,name))return '';
 return `<span class="ratingMark ${name}" title="${name}"><b aria-hidden="true">${symbols[name]}</b><span${compact?' class="sr"':''}>${name}</span></span>`;
}
import { lessons } from './lessons.js?v=20';
import { Chess } from './lib/chess.js';
import { gradeMove, factGrade, passTurn, toSan } from './analyze.js';

const names = { p:'pawn', n:'knight', b:'bishop', r:'rook', q:'queen', k:'king' };
const side = c => c === 'w' ? 'White' : 'Black';
const rank = r => r.mate == null ? r.cp : Math.sign(r.mate)*100000 - r.mate;

// Describe changes in the actual position. A line is an example, not a forced sequence.
// Replay only the supplied line. Track net exchanges rather than treating the
// first capture in an exchange as proof that a piece was lost.
export function consequence(fen,line){
  const c=new Chess(fen),me=c.turn(),values={p:1,n:3,b:3,r:5,q:9};
  const replies=[],losses=[];
  let net=0;
  try {
    for(const [i,san] of line.slice(0,7).entries()){
      const m=c.move(san);
      const sign=m.color===me?1:-1;
      if(m.captured) net+=sign*values[m.captured];
      if(m.promotion) net+=sign*(values[m.promotion]-1);
      if(i===1) replies.push(m.san);
      if(m.color!==me && m.captured) losses.push(m);
      if(c.isCheckmate() && m.color!==me)
        return i===1?m.san+' is checkmate.':'In this line, '+replies[0]+' leads to checkmate with '+m.san+'.';
    }
  } catch {return '';}
  if(net<0 && losses.length){
    const m=losses.at(-1);
    return 'In this line, '+m.san+' takes your '+names[m.captured]+' on '+m.to+
      '. After '+line[Math.min(line.length,7)-1]+', you’re down '+Math.abs(net)+' material point'+(net===-1?'':'s')+' from the start of the line.';
  }
  return '';
}

export function changes(fen, san) {
  const before = new Chess(fen), after = new Chess(fen);
  const m = after.move(san);
  if (after.isCheckmate()) return [san+' is checkmate.'];
  if (after.isDraw()) return [san+' draws the game.'];
  const notes = [];
  if (m.captured) notes.push(san+' takes the '+names[m.captured]+' on '+m.to+'.');
  if (m.promotion) notes.push('The pawn promotes to a '+names[m.promotion]+'.');
  if (after.inCheck()) notes.push(side(after.turn())+' must answer check.');
  const king = after.board().flat().find(p=>p?.type==='k' && p.color===m.color).square;
  const near = s => Math.abs(s.charCodeAt(0)-king.charCodeAt(0))<=1 && Math.abs(s[1]-king[1])<=1;
  for (const p of after.board().flat()) {
    if (!p || p.type==='k') continue;
    const friend = p.color===m.color;
    if (friend ? !near(p.square) : p.type==='p') continue;
    const prior = before.attackers(p.square,m.color);
    for (const from of after.attackers(p.square,m.color)) {
      if (prior.includes(from)) continue;
      const piece = after.get(from);
      if (friend && (from===m.to || piece.type==='k' || p.square===m.to)) continue;
      const verb = friend ? 'defends' : 'attacks';
      const lead = from===m.to ? 'The ' : san+' opens a line. The ';
      notes.push(lead+names[piece.type]+' on '+from+' now '+verb+' the '+names[p.type]+' on '+p.square+'.');
    }
  }
  const passed = passTurn(after.fen());
  if (passed) {
    const mate = new Chess(passed).moves().find(s=>s.endsWith('#'));
    if (mate) notes.push(side(m.color)+' threatens '+mate+' if left unanswered.');
  }
  return notes;
}

export function score(row, turn, player) {
  const sign = turn===player ? 1 : -1;
  if (row.mate != null) return (row.mate*sign>0?'Mate for ':'Mate against ')+side(player)+' in '+Math.abs(row.mate);
  const value = sign*row.cp/100;
  return (value>0?'+':'')+value.toFixed(2);
}

function replay(root, moves) {
  const c = new Chess(root);
  for (const move of moves) c.move(move);
  return c;
}

export function explore(el, board, getEngine, player, facts, game = null) {
  const strip = el.querySelector('.lineplay p');
  const back = el.querySelector('[data-step="-1"],[data-go="-1"]');
  const next = el.querySelector('[data-step="1"],[data-go="1"]');
  const box = document.createElement('section');
  box.className='explore';
  box.innerHTML=`<div class="turn"></div><div class="tools"><button class="btn why"></button>
    ${game?'<button class="btn suggestions">Next moves</button>':''}
    <button class="btn options">Tools</button></div>
    <button class="link undo" hidden>Return to fork</button>
    <div class="finding" role="status"></div><div class="choices"></div>
    <label hidden>Explored lines<select></select></label>
    <small class="soft source"></small>`;
  strip.parentElement.after(box);
  const $ = s => box.querySelector(s);
  const why = $('.why'), undo = $('.undo'), menu = $('select'), finding = $('.finding');
  const choices = $('.choices');
  const cache = new Map(), trees = new Map();
  let tree, branch, index, revision = 0;
  let cursor, positionId=0, timer;
  const movesMenu=document.createElement('select');
  const replies=document.createElement('div');
  const resume=document.createElement('button');
  const badge=document.createElement('div');
  if (game) {
    badge.className='line-status';
    el.prepend(badge);
    resume.className='link resume';
    resume.textContent='Back to game';
    resume.onclick=()=>jump(tree[0],tree[0].at);
    movesMenu.setAttribute('aria-label','Jump to move');
    movesMenu.onchange=()=>jump(branch,Number(movesMenu.value));
    strip.replaceChildren(movesMenu);
    replies.className='replies';
    $('.tools').after(replies);
  }

  const guide=document.createElement('div');
  guide.className='moveGuide';
  strip.parentElement.before(guide);
  let visible=true, delayed;
  function annotate(move,mark,arrow,initial){
    guide.replaceChildren();
    const hit=bookMove(move);
    const primary=move && move.from+move.to;
    const alternative=mark && mark.best.slice(0,4)!==primary;
    const arrows=[];
    if(primary)arrows.push({uci:primary,tone:mark?.label||(hit?'Book':'played')});
    if(alternative)arrows.push({uci:mark.best,tone:'Best'});
    if(arrow&&!primary)arrows.push({uci:arrow.from+arrow.to,tone:tree[0].tone||'played'});
    if(mark){
      guide.innerHTML=stamp(mark);
      const text=document.createElement('strong');
      text.textContent=move.san;
      guide.append(text);
      if(alternative){
        const c=new Chess(move.before);
        const u=mark.best;
        const best=c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});
        const hint=document.createElement('span');
        hint.className='better';
        hint.textContent='★ '+best.san;
        hint.title='Best move instead';
        guide.append(hint);
      }
    }
    if(hit){
      const row=document.createElement('div');
      row.className='bookRow';
      row.innerHTML=stamp({label:'Book'});
      const title=document.createElement('span');
      title.textContent=hit.name||(!branch.parent&&game?.trail[index-1]?.name)||'Opening theory';
      const href=trainerLink(title.textContent);
      if(href){
        const a=document.createElement('a');
        a.href=href;a.textContent=title.textContent+' →';row.append(a);
      }else row.append(title);
      guide.prepend(row);
    }else if(game&&!branch.parent&&index>1&&game.trail[index-2]?.book){
      const note=document.createElement("small");
      note.className="bookRow soft";
      note.textContent="Outside the opening book · Check the engine rating.";
      guide.prepend(note);
    }
    board.reviewMark=mark?{square:move.to,html:stamp(mark,true)}:null;
    const toggle=document.createElement('button');
    toggle.className='link';
    const paint=(first)=>{
      toggle.textContent=visible?'Hide arrows':'Show arrows';
      toggle.setAttribute('aria-pressed',String(visible));
      board.arrows=visible?arrows:[];
      if(first)first(board.arrows);else board.draw();
    };
    toggle.onclick=()=>{visible=!visible;paint()};
    if(arrows.length)guide.append(toggle);
    paint(initial);
  }
  const legend=document.createElement('details');
  legend.className='gradeKey';
  legend.innerHTML='<summary>Move ratings</summary>'+Object.keys(symbols).map(label=>stamp({label})).join(' ')+
   '<p>Book means the move appears in the Lichess opening database. A known line can still be risky. Best matches Stockfish’s first choice in this search. Other moves can score equally well. A star shows the top move from the same position. A miss loses a winning chance or mate. Mistakes cost 10+ win points and blunders 25+. Brilliant marks a top move with a sound-looking sacrifice. Ratings can change with search depth.</p>';
  box.append(legend);

  function panel(name) {
    box.dataset.panel=name;
    for(const b of box.querySelectorAll('.tools button')) b.setAttribute('aria-expanded',b.classList.contains(name||'none'));
    if(name!=='why') clearHighlights();
  }
  for (const name of ['suggestions','options']) {
    const b=$('.'+name);
    if(b) b.onclick=()=>panel(box.dataset.panel===name?'':name);
  }

  function moveLabel(i,san) {
    const offset=tree[0].fen.split(' ')[1]==='b'?1:0;
    const number=Number(tree[0].fen.split(' ')[5])+Math.floor((i+offset)/2);
    return number+((i+offset)%2?'… ':'. ')+san;
  }

  function gameControls() {
    const label=branch.parent?'Variation '+tree.indexOf(branch):'Your game';
    badge.replaceChildren(label,resume);
    resume.hidden=!branch.parent;
    if (movesMenu.boundBranch===branch && movesMenu.options.length===branch.moves.length+1) {
      movesMenu.value=String(index);
      return;
    }
    movesMenu.boundBranch=branch;
    movesMenu.replaceChildren(new Option('Start position','0'));
    branch.moves.forEach((san,i)=>{
      const part=branch.parent && i>branch.fork?' · Engine':'';
      movesMenu.add(new Option(moveLabel(i,san)+part+(!branch.parent&&game.trail[i]?.book?' 📖 Book':'')+(!branch.parent && game.marks[i]?' '+symbols[game.marks[i].label]+' '+game.marks[i].label:''),String(i+1)));
    });
    movesMenu.value=String(index);
    next.disabled=index>=branch.moves.length;
  }

  // Keep analysis of the position on screen separate from the explanation of the last move.
  function nextMoves(c,done) {
    const id=++positionId;
    clearTimeout(timer);
    replies.replaceChildren();
    if (done) return;
    replies.textContent='Stockfish is checking replies…';
    const current=()=>id===positionId && el.isConnected;
    timer=setTimeout(async()=>{
      if (!current()) return;
      try {
        const rows=await search(c);
        if (!current()) return;
        if (branch.parent && index===branch.moves.length) {
          branch.moves.push(...rows[0].line);

          gameControls();
        }
        const title=document.createElement('strong');
        title.textContent=side(c.turn())+' · Stockfish options';
        replies.replaceChildren(title);
        for (const row of rows) {
          const b=document.createElement('button');
          const san=row.line[0];
          const lead=document.createElement('b');
          lead.textContent=san;
          const follow=document.createElement('span');
          follow.textContent=row.line.slice(1,4).join(' ');
          const evaluation=document.createElement('span');
          evaluation.textContent=describe(row,c.turn());
          b.append(lead,follow,evaluation);
          b.onclick=()=>{if(current()) fork(san,index);};
          replies.append(b);
        }
      } catch {
        if (!current()) return;
        const retry=document.createElement('button');
        retry.textContent='Retry Stockfish';
        retry.onclick=()=>nextMoves(c,done);
        replies.replaceChildren(retry);
      }
    },240);
  }


  function show(line) {
    if (!trees.has(line)) trees.set(line,[{fen:line.fen, moves:line.san, label:game?'Your game':'Original line', at:0, tone:line.tone,test:line.test}]);
    tree=trees.get(line);
    $('.source').textContent = line.of==='game' ? 'Only the first move is from your game. Stockfish projects both sides after it.' :
      line.of==='threat' ? 'Hypothetical threat if the opponent could move again.' : 'Stockfish continuation. Other replies are possible.';

    jump(tree[0],0);
  }

  function clearHighlights() {
    board.el.querySelectorAll('.lesson-square').forEach(s=>s.classList.remove('lesson-square'));
  }

  function teach(ideas,host=finding) {
    if (!ideas.length) return;
    const block=document.createElement('div');
    block.className='lesson';
    const more=document.createElement('details');
    const summary=document.createElement('summary');
    summary.textContent='More ideas';
    more.append(summary);
    for (const [i,idea] of ideas.slice(0,3).entries()) {
      const heading=document.createElement('strong');
      heading.textContent=idea.title;
      const body=document.createElement('p');
      body.textContent=idea.text;
      const button=document.createElement('button');
      button.className='link';
      button.textContent='Show squares';
      button.setAttribute('aria-pressed','false');
      button.onclick=()=>{
        const active=button.getAttribute('aria-pressed')==='true';
        clearHighlights();
        for (const b of block.querySelectorAll('button')) {
          b.setAttribute('aria-pressed','false');
          b.textContent='Show squares';
        }
        if (active) return;
        for (const square of idea.squares) board.el.querySelector('[data-square="'+square+'"]')?.classList.add('lesson-square');
        board.el.scrollIntoView({block:'center'});
        button.setAttribute('aria-pressed','true');
        button.textContent='Hide squares';
      };
      (i?more:block).append(heading,body,button);
    }
    if (ideas.length>1) block.append(more);
    host.append(block);
  }

  function jump(target, at, analyze = true) {
    revision++;
    // On the recorded line, use the PGN positions directly for jumps and backward steps.
    let last=null;
    if (game) {
      if (!target.parent) {
        last=game.moves[at-1];
        cursor=new Chess(last?.after || target.fen);
      } else if (branch===target && at===index+1) last=cursor.move(target.moves[index]);
      else {
        cursor=replay(target.fen,target.moves.slice(0,Math.max(0,at-1)));
        if (at) last=cursor.move(target.moves[at-1]);
      }
    }
    branch=target;
    index=at;
    branch.at=index;
    const {fen,moves}=branch;
    const c=game?cursor:replay(fen,moves.slice(0,index));
    $('.source').hidden=!!game || !!branch.parent;
    if (!game) last=c.history({verbose:true}).at(-1);
    const arrow=!game && !index && moves.length ? new Chess(fen).move(moves[0]) : null;
    const done=c.isGameOver();
    board.onMove = done ? null : mv=>fork(mv.san,index);
    const savedWin=game ? (branch.parent ? undefined : game.graph[index]) : fen!==facts?.fen ? undefined : index===0 ? facts.winChanceBefore :
      index!==1 ? undefined : moves[0]===facts.played.move ? facts.played.winChanceAfter :
      moves[0]===facts.best.move ? facts.winChanceBefore : facts.alternatives?.find(a=>a.move===moves[0])?.winChance;
    clearTimeout(delayed);
    let mark=null;
    const saved=game&&!branch.parent;
    if(saved&&index)mark=game.marks[index-1];
    let shown=last;
    if(!game&&!branch.parent&&index<=1&&fen===facts?.fen&&moves.length){
      shown=last||arrow;
      const option=tree[0].test||facts.alternatives?.find(a=>a.move===shown.san);
      if(shown.san===facts.best.move)mark=factGrade(facts,{move:shown.san,winChance:facts.winChanceBefore});
      else if(shown.san===facts.played.move)mark=factGrade(facts);
      else if(option)mark=factGrade(facts,option);
    }
    annotate(shown,mark,arrow,arrows=>board.show(c.fen(),{
      savedWin,arrows,marks:last?{[last.from]:'last',[last.to]:'last'}:{}
    }));
    if(last&&!mark&&(game||branch.parent)){
      const here=branch, step=index;
      const valid=()=>here===branch&&step===index&&el.isConnected;
      delayed=setTimeout(async()=>{
        if(!valid())return;
        try{
          const best=(await search(new Chess(last.before)))[0];
          if(!valid())return;
          const pos=new Chess(last.after);
          const reply=pos.isGameOver()?null:(await search(pos))[0];
          if(!valid())return;
          const after=reply?100-reply.win:pos.isCheckmate()?100:50;
          const result=gradeMove(last,best.pv[0],best.win,after,best.pv,best.mate>0,reply?.mate<0);
          if(saved&&result){
            game.marks[step-1]=result;
            movesMenu.boundBranch=null;
            gameControls();
          }
          annotate(last,result,null);
        }catch{ /* Keep normal replay available offline. */ }
      },300);
    }
    if (game) gameControls();
    else {
      strip.replaceChildren();
      moves.forEach((san,i)=>{
        const button=document.createElement('button');
        button.textContent=san;
        button.setAttribute('aria-pressed',i+1===index);
        button.onclick=()=>jump(branch,i+1);
        strip.append(button);
      });
    }
    back.disabled=!index;
    next.disabled=index===moves.length;
    undo.hidden=!branch.parent;
    if (game) {
      undo.textContent='Undo branch';
      next.setAttribute('aria-label',branch.parent?'Next engine move':'Next game move');
    }
    menu.parentElement.hidden=tree.length<2;
    menu.replaceChildren(...tree.map((b,i)=>new Option(b.label,String(i))));
    menu.value=String(tree.indexOf(branch));

    $('.turn').textContent = done ? (c.isCheckmate()?'Checkmate':'Draw') :
      side(c.turn())+' to move · Try any legal move.';

    why.hidden=!index && (done || !!game);
    why.textContent=index?'Why '+moves[index-1]+'?':'Compare options';
    if (game) { replies.after(finding); finding.after(choices); }
    $('.suggestions')?.toggleAttribute('hidden',done);
    finding.textContent='';
    choices.replaceChildren();
    if (game) nextMoves(new Chess(c.fen()),done);
    if (analyze) {
      if(branch.parent && index===branch.fork+1) {panel('why'); explain(index-1);}
      else if(box.dataset.panel==='why' || !box.dataset.panel || done) panel('');
    }
  }

  function fork(san,at) {
    const parent=branch;
    if (game && !parent.parent) parent.at=at;
    let child=tree.find(b=>b.parent===parent && b.fork===at && b.moves[at]===san);
    if (!child) {
      const prefix=parent.moves.slice(0,at);
      const label=game ? tree.length+' · '+(parent.parent?'From '+tree.indexOf(parent)+' · ':'')+moveLabel(at,san)
        : tree.length+' · '+(prefix.length?'After '+prefix.slice(-2).join(' ')+' → ':'')+san;
      child={parent,fen:parent.fen,moves:[...prefix,san],fork:at,label};
      tree.push(child);
    }
    jump(child,at+1);
  }

  function describe(row,turn) {
    if (row.mate!=null) return side(row.mate>0?turn:(turn==='w'?'b':'w'))+' M'+Math.abs(row.mate);
    const value=Number(score(row,turn,player));
    if (!value) return 'Equal';
    const ahead=value>0 ? player : (player==='w'?'b':'w');
    return side(ahead)+' +'+Math.abs(value).toFixed(2);
  }

  function search(c) {
    const fen=c.fen();
    if (!cache.has(fen)) {
      if (cache.size>=128) cache.delete(cache.keys().next().value);
      const pending=getEngine().search(fen,{nodes:500000,multipv:3}).then(rows=>{
        const results=rows.map(row=>({ ...row, line:toSan(fen,row.pv).san })).filter(r=>r.line.length);
        if (!results.length) throw Error('No line');
        results.sort((a,b)=>rank(b)-rank(a));
        return results;
      }).catch(err=>{cache.delete(fen); throw err;});
      cache.set(fen,pending);
    }
    return cache.get(fen);
  }

  async function explain(at) {
    clearHighlights();
    const ticket=++revision;
    const current=()=>ticket===revision && el.isConnected;
    const c=game && !branch.parent ? new Chess(game.moves[at]?.before || branch.fen) : replay(branch.fen,branch.moves.slice(0,at));
    const san=branch.moves[at];
    const notes=san?changes(c.fen(),san):[];
    const original=branch.parent && at===branch.fork ? branch.parent.moves[at] : null;
    const comparisons=[];
    if (original && original!==san) {
      const contrast=changes(c.fen(),original).filter(note=>!notes.includes(note));
      if (contrast.length) comparisons.push('Instead, '+contrast.join(' '));
    }
    if (game) finding.after(choices);
    choices.replaceChildren();
    finding.textContent=[...notes,'Stockfish is comparing moves…'].join(' ');
    try {
      const rows=await search(c);
      if (!current()) return;
      const after=new Chess(c.fen());
      if (san) after.move(san);
      const terminal=after.isGameOver();
      let played=rows.find(r=>r.line[0]===san);
      const separate = san && !played;
      if (separate) {
        const reply=terminal?null:(await search(after))[0];
        if (!current()) return;
        played={line:[san,...(reply?.line||[])],cp:reply?-reply.cp:0,mate:reply?.mate!=null?-reply.mate:null};
      }
      if (!game && san && branch.parent && at===branch.fork && branch.moves.length===at+1) {
        branch.moves.push(...played.line.slice(1));
        // Refresh controls without launching the search again.
        jump(branch,index,false);
      }
      if (san && !terminal) {
        const reply=played.line[1];
        if (reply) {
          notes.push('One reply is '+reply+'.',...changes(after.fen(),reply));
          const captures=replay(after.fen(),played.line.slice(1,5)).history({verbose:true})
            .slice(1).filter(m=>m.captured).map(m=>m.san+' takes the '+names[m.captured]);
          if (captures.length) notes.push('Later in this line, '+captures.join(', then ')+'.');
        }
        if (separate) {
          notes.push(san+' was checked separately. Scores from different searches can vary.');
        } else if (played.cp!=null && rows[0].cp!=null && Math.abs(played.cp-rows[0].cp)<30 && rows.length>1 && (played!==rows[0] || (rows[1].cp!=null && Math.abs(played.cp-rows[1].cp)<30))) {
          notes.push('Several moves score close together. This line is one possibility.');
        } else if (played!==rows[0]) {
          notes.push('This search prefers '+rows[0].line[0]+' ('+describe(rows[0],c.turn())+') over '+san+' ('+describe(played,c.turn())+').');
        } else notes.push(san+' ranks first in this search.');
      }
      // Show a concrete consequence of a different choice when the PV contains one.
      if (san && !terminal && !comparisons.length) {
        for (const alt of rows) {
          if (alt===played || !alt.line[1]) continue;
          const position=replay(c.fen(),[alt.line[0]]);
          const danger=changes(position.fen(),alt.line[1]);
          if (!danger.some(t=>t.includes('threatens') || t.includes('attacks the queen') || t.includes('checkmate'))) continue;
          comparisons.push('After '+alt.line[0]+', watch for '+alt.line[1]+'. '+danger.join(' '));
          break;
        }
      }
      finding.replaceChildren();
      let analysis=finding;
      if (san && !terminal) {
        const ideas=lessons(c.fen(),san,played.line,played===rows[0]);
        const best=rows[0];
        const costly=played!==best && rank(best)-rank(played)>=70;
        if (costly) {
          const lead=document.createElement('strong');
          const reply=played.line[1];
          lead.textContent=san+(played.mate<0?' allows forced mate':best.mate>0?' misses a forced mate':' falls short')+
            (reply?' after '+reply:'')+'.';
          const reason=document.createElement('p');
          const cost=consequence(c.fen(),played.line);
          const evidence=cost || (reply?changes(after.fen(),reply).slice(0,2).join(' '):'');
          reason.textContent=(evidence?evidence+' ':'')+
            'Stockfish prefers '+best.line[0]+' ('+describe(best,c.turn())+') to '+san+' ('+describe(played,c.turn())+').';
          finding.append(lead,reason);
        } else {
          const reply=played.line[1];
          if(reply?.includes('x')) {
            const capture=document.createElement('p');
            capture.textContent='In this line, '+changes(after.fen(),reply)[0]+
              (played!==best?' Compare '+best.line[0]+' before deciding.':' This is still the top move in this search.');
            finding.append(capture);
          }
          teach(ideas);
        }
        if (costly || ideas.length) {
          analysis=document.createElement('details');
          const heading=document.createElement('summary');
          heading.textContent='Stockfish line · '+played.line.slice(0,4).join(' ');
          analysis.append(heading);
          finding.append(analysis);
          if(costly) teach(ideas,analysis);
        }
      }
      for (const text of [notes.join(' '),comparisons.join(' ')]) {
        if (!text) continue;
        const p=document.createElement('p');
        p.textContent=text;
        analysis.append(p);
      }
      for (const d of finding.querySelectorAll(':scope > details')) d.name='explanation';
      const hint=document.createElement('small');
      if (game) {
        const alternatives=document.createElement('details');
        const summary=document.createElement('summary');
        summary.textContent='Alternatives to '+san;
        alternatives.name='explanation';
        alternatives.append(summary);
        finding.append(alternatives);
        alternatives.append(choices);
      }
      hint.textContent='Deeper Stockfish search · Tap a move to follow its line. Scores may differ from the quick bar.';
      choices.append(hint);
      const options=played && !rows.includes(played)?[...rows,played]:[...rows];
      options.sort((a,b)=>rank(b)-rank(a));
      for (const row of options) {
        const button=document.createElement('button');
        button.className='chip';
        button.textContent=row.line[0]+' · '+(terminal && row===played && after.isCheckmate()?'Checkmate':describe(row,c.turn()));
        button.setAttribute('aria-pressed',row===played);
        button.onclick=()=>{
          if (branch.parent && at===branch.fork && row.line[0]===san) jump(branch,at+1);
          else fork(row.line[0],at);
        };
        choices.append(button);
      }
    } catch {
      if (current()) finding.textContent='Stockfish could not finish. Tap the analysis button to retry.';
    }
  }

  why.onclick=()=>{
    if(box.dataset.panel==='why') return panel('');
    panel('why');
    if (game) replies.before(finding);
    explain(Math.max(0,index-1));
  };
  undo.onclick=()=>jump(branch.parent,branch.fork);
  menu.onchange=()=>{const target=tree[Number(menu.value)]; jump(target,target.at);};
  back.onclick=()=>jump(branch,index-1);
  next.onclick=()=>jump(branch,index+1);
  if(game)show.seek=at=>jump(tree[0],at);
  return show;
}
