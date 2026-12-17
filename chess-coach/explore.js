import { lessons } from './lessons.js?v=12';
import { Chess } from './lib/chess.js';
import { passTurn, toSan } from './analyze.js';

const names = { p:'pawn', n:'knight', b:'bishop', r:'rook', q:'queen', k:'king' };
const side = c => c === 'w' ? 'White' : 'Black';
const rank = r => r.mate == null ? r.cp : Math.sign(r.mate)*100000 - r.mate;

// Describe changes in the actual position. A line is an example, not a forced sequence.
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

export function explore(el, board, getEngine, player, facts) {
  const strip = el.querySelector('.lineplay p');
  const back = el.querySelector('[data-step="-1"]'), next = el.querySelector('[data-step="1"]');
  const box = document.createElement('section');
  box.className='explore';
  box.innerHTML=`<div class="turn"></div><div class="tools"><button class="btn why"></button>
    <button class="btn undo" hidden>Return to fork</button></div>
    <div class="finding" role="status"></div><div class="choices"></div>
    <label hidden>Explored lines<select></select></label>
    <small class="soft source"></small>`;
  strip.parentElement.after(box);
  const $ = s => box.querySelector(s);
  const why = $('.why'), undo = $('.undo'), menu = $('select'), finding = $('.finding');
  const choices = $('.choices');
  const cache = new Map(), trees = new Map();
  let tree, branch, index, revision = 0;

  function show(line) {
    if (!trees.has(line)) trees.set(line,[{fen:line.fen, moves:line.san, label:'Original line', at:0, tone:line.tone}]);
    tree=trees.get(line);
    $('.source').textContent = line.of==='game' ? 'Only the first move is from your game. Stockfish projects both sides after it.' :
      line.of==='threat' ? 'Hypothetical threat if the opponent could move again.' : 'Stockfish continuation. Other replies are possible.';
    jump(tree[0],0);
  }

  function clearHighlights() {
    board.el.querySelectorAll('.lesson-square').forEach(s=>s.classList.remove('lesson-square'));
  }

  function teach(ideas) {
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
    finding.append(block);
  }

  function jump(target, at, analyze = true) {
    revision++;
    branch=target;
    index=at;
    branch.at=index;
    const {fen,moves}=branch;
    const c=replay(fen,moves.slice(0,index));
    $('.source').hidden=!!branch.parent;
    const last=c.history({verbose:true}).at(-1);
    const arrow=!index && moves.length ? new Chess(fen).move(moves[0]) : null;
    const done=c.isGameOver();
    board.onMove = done ? null : mv=>fork(mv.san,index);
    const savedWin=fen!==facts?.fen ? undefined : index===0 ? facts.winChanceBefore :
      index!==1 ? undefined : moves[0]===facts.played.move ? facts.played.winChanceAfter :
      moves[0]===facts.best.move ? facts.winChanceBefore : facts.alternatives?.find(a=>a.move===moves[0])?.winChance;
    board.show(c.fen(),{savedWin,marks:last?{[last.from]:'last',[last.to]:'last'}:{},
      arrows:arrow?[{uci:arrow.from+arrow.to,tone:tree[0].tone}]:[]});
    strip.replaceChildren();
    moves.forEach((san,i)=>{
      const button=document.createElement('button');
      button.textContent=san;
      button.setAttribute('aria-pressed',i+1===index);
      button.onclick=()=>jump(branch,i+1);
      strip.append(button);
    });
    back.disabled=!index;
    next.disabled=index===moves.length;
    undo.hidden=!branch.parent;
    menu.parentElement.hidden=tree.length<2;
    menu.replaceChildren(...tree.map((b,i)=>new Option(b.label,String(i))));
    menu.value=String(tree.indexOf(branch));

    $('.turn').textContent = done ? (c.isCheckmate()?'Checkmate':'Draw') :
      side(c.turn())+' to move · Tap a piece and a square to try a move.';

    why.hidden=!index && done;
    why.textContent=index?'Why '+moves[index-1]+'?':'Compare options';
    finding.textContent='';
    choices.replaceChildren();
    if (analyze && branch.parent && index===branch.fork+1) explain(index-1);
  }

  function fork(san,at) {
    const parent=branch;
    let child=tree.find(b=>b.parent===parent && b.fork===at && b.moves[at]===san);
    if (!child) {
      const prefix=parent.moves.slice(0,at);
      const label=tree.length+' · '+(prefix.length?'After '+prefix.slice(-2).join(' ')+' → ':'')+san;
      child={parent,fen:parent.fen,moves:[...prefix,san],fork:at,label};
      tree.push(child);
    }
    jump(child,at+1);
  }

  function search(c) {
    const fen=c.fen();
    if (!cache.has(fen)) {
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
    const c=replay(branch.fen,branch.moves.slice(0,at));
    const san=branch.moves[at];
    const notes=san?changes(c.fen(),san):[];
    const original=branch.parent && at===branch.fork ? branch.parent.moves[at] : null;
    const comparisons=[];
    if (original && original!==san) {
      const contrast=changes(c.fen(),original).filter(note=>!notes.includes(note));
      if (contrast.length) comparisons.push('Instead, '+contrast.join(' '));
    }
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
      if (san && branch.parent && at===branch.fork && branch.moves.length===at+1) {
        branch.moves.push(...played.line.slice(1));
        // Refresh controls without launching the search again.
        jump(branch,index,false);
      }
      const describe = r => {
        const value=score(r,c.turn(),player);
        if (r.mate!=null) return value;
        if (!Number(value)) return 'Equal';
        const ahead=Number(value)>0 ? player : (player==='w'?'b':'w');
        return side(ahead)+' +'+Math.abs(Number(value)).toFixed(2);
      };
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
          notes.push('This search prefers '+rows[0].line[0]+' ('+describe(rows[0])+') over '+san+' ('+describe(played)+').');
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
        teach(ideas);
        if (ideas.length) {
          analysis=document.createElement('details');
          const heading=document.createElement('summary');
          heading.textContent='Stockfish line · '+played.line.slice(0,4).join(' ');
          analysis.append(heading);
          finding.append(analysis);
        }
      }
      for (const text of [notes.join(' '),comparisons.join(' ')]) {
        if (!text) continue;
        const p=document.createElement('p');
        p.textContent=text;
        analysis.append(p);
      }
      const hint=document.createElement('small');
      hint.textContent='Deeper Stockfish search · Tap a move to follow its line. Scores may differ from the quick bar.';
      choices.append(hint);
      const options=played && !rows.includes(played)?[...rows,played]:[...rows];
      options.sort((a,b)=>rank(b)-rank(a));
      for (const row of options) {
        const button=document.createElement('button');
        button.className='chip';
        button.textContent=row.line[0]+' · '+(terminal && row===played && after.isCheckmate()?'Checkmate':describe(row));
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

  why.onclick=()=>explain(Math.max(0,index-1));
  undo.onclick=()=>jump(branch.parent,branch.fork);
  menu.onchange=()=>{const target=tree[Number(menu.value)]; jump(target,target.at);};
  back.onclick=()=>jump(branch,index-1);
  next.onclick=()=>jump(branch,index+1);
  return show;
}
