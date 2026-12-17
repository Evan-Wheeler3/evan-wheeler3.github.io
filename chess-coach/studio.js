import { Chess, SQUARES } from './lib/chess.js';
import { Board } from './board.js';
import { THEMES } from './analyze.js';
import { session, scoreRange } from './insights.js';

export function memory(state, m) {
  if (m.kind !== 'mistake') return [];
  const dates = new Map(state.games.map(g => [g.id, g.played_at]));
  const seen = new Set();
  return state.moments.filter(x => x.theme === m.theme && dates.get(x.game_id) &&
    dates.get(x.game_id) < dates.get(m.game_id))
    .sort((a,b) => dates.get(b.game_id) - dates.get(a.game_id))
    .filter(x => !seen.has(x.game_id) && seen.add(x.game_id))
    .slice(0,3).map(x => ({
      localId: x.id, date: new Date(dates.get(x.game_id)).toISOString().slice(0,10),
      theme: x.theme, moveNumber: 1 + Math.floor(x.ply / 2), loss: Math.round(x.win_loss)
    }));
}

export function week(view, state, habits, start, size = 6) {
  const now = new Date();
  const day = (now.getDay()+6)%7;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate()-day);
  const attempts = state.attempts.filter(a => a.at >= +monday);
  const due = state.moments.filter(m => m.due_at <= +now);
  const topics = habits.map(h => h.theme);
  const plan = [topics[0], 'review', topics[1] || topics[0], 'transfer', topics[0], 'mix', 'review'];
  const labels = {review:'Revisit past misses', transfer:'Unseen positions', mix:'Mixed practice'};
  const box = document.createElement('section');
  box.className = 'card';
  box.innerHTML = '<h2>Your week</h2><p class="soft">' + attempts.filter(a=>a.failed_step==='none').length +
    ' solved in ' + attempts.length + ' attempts since Monday</p>';
  plan.forEach((topic,i) => {
    const btn = document.createElement('button');
    btn.className = 'practice';
    const pool = topic === 'review' ? due.filter(m=>m.due_at && !m.streak) :
      topic === 'transfer' ? due.filter(m=>!m.due_at && m.theme !== topics[0]) : due;
    const ids = session(pool, THEMES[topic] ? {theme:topic} : null, size);
    btn.disabled = !ids.length;
    btn.textContent = (i===day?'Today':'Mon Tue Wed Thu Fri Sat Sun'.split(' ')[i]) + ' · ' +
      (labels[topic] || THEMES[topic].name) + ' · ' + ids.length;
    if (i===day) btn.setAttribute('aria-current','date');
    btn.onclick = () => start(ids);
    box.append(btn);
  });
  box.insertAdjacentHTML('beforeend','<small>Counts reflect what’s due now. Focus days mix the target theme with other positions.</small>');
  view.append(box);
}

// Each signal uses only games where the relevant situation occurred.
export function signals(games) {
  const rows = Array.from({length:8},()=>[]);
  for (const g of games) {
    const errors = (g.moments || []).filter(m=>m.kind==='mistake');
    const clean = fn => !errors.some(fn);
    rows[0].push(clean(m=>['missed_tactic','missed_mate'].includes(m.theme)));
    const graph = g.summary?.graph || [];
    const decisions = graph.slice(0,-1).map((v,i)=>({v,i})).filter(x=>x.i%2===(g.color==='w'?0:1));
    if (decisions.length) rows[1].push(decisions.every(({v,i})=>v-graph[i+1]<15));
    if (graph.length>32) rows[2].push(clean(m=>m.theme==='plan'));
    rows[3].push(clean(m=>['ignored_threat','allowed_mate','allowed_tactic','hung_moved'].includes(m.theme)));
    if (g.summary?.pressure !== undefined && g.summary.pressure) rows[4].push(clean(m=>m.low_time));
    if (g.summary?.endgames?.length) rows[5].push(clean(m=>m.phase==='endgame'));
    if (decisions.some(x=>x.v>=80)) rows[6].push(g.result==='win');
    if (g.opening) rows[7].push(clean(m=>m.phase==='opening'));
  }
  return rows.map(r=>({n:r.length,...scoreRange(r.filter(Boolean).length,0,r.length)}));
}

export function profile(view,state,showExample) {
  const games = state.games.filter(g=>g.analyzed_at).sort((a,b)=>b.played_at-a.played_at);
  if (!games.length) return;
  const current = signals(games.slice(0,30)), past = signals(games.slice(30,60));
  const names = ['Tactics','Calculation','Planning','Defense','Time pressure','Endgames','Conversion','Openings'];
  const point = (i,r) => [110+r*Math.sin(i*Math.PI/4),110-r*Math.cos(i*Math.PI/4)].join(',');
  const shape = (data,color) => data.map((x,i)=>{
    const next = data[(i+1)%8];
    if (!x.n) return '';
    const p = point(i,.86*x.score);
    return '<g stroke="'+color+'" fill="'+color+'">'+(next.n?'<polyline fill="none" stroke-width="2" points="'+p+' '+point(i+1,.86*next.score)+'"/>':'')+'<circle cx="'+p.split(',')[0]+'" cy="'+p.split(',')[1]+'" r="3"/></g>';
  }).join('');
  const box = document.createElement('section');
  box.className='card dna';
  box.innerHTML = `<h2>Chess DNA</h2><p class="soft">${games.length<10 ? 'Early results from '+games.length+' analyzed game'+(games.length===1?'':'s')+'. The chart appears after 10 games.' : 'Latest '+Math.min(30,games.length)+' games in green'+(games.length>30?' · earlier games in gray':'')}</p>
    <svg viewBox="0 0 220 220" role="img" aria-label="Eight indicators, numbered in table order">
    ${[22,44,66,86].map(r=>'<polygon fill="none" stroke="var(--line)" points="'+current.map((_,i)=>point(i,r)).join(' ')+'"/>').join('')}
    ${current.map((_,i)=>'<text text-anchor="middle" dy="4" fill="currentColor" transform="translate('+point(i,101)+')">'+(i+1)+'</text>').join('')}
    ${shape(past,'#969da6')}${shape(current,'var(--good)')}</svg>
    <p class="small soft">Higher is better. Tap a score for its meaning, uncertainty and a training tip.</p>
    <div class="signals"></div>
    <details><summary>About the numbers</summary>The analysis examines selected mistakes in depth, so some go uncounted. Each percentage is the share of eligible games meeting the rule. The 95% Wilson range shows sampling uncertainty. A wider range means less certainty. Blank axes have no eligible games.</details>`;
  if (games.length<10) box.querySelector('svg').remove();
  const rules = [
    ['No missed material win or mate','List forcing moves before choosing.',m=>['missed_tactic','missed_mate'].includes(m.theme)],
    ['No drop of 15 or more win chance points on your turn in the quick scan','Calculate their strongest reply.',m=>m.win_loss>=15],
    ['No planning error in games longer than 16 moves','Improve your least active piece.',m=>m.theme==='plan'],
    ['No missed threat, exposed piece, tactic or mate allowed','Check what changed on their last move.',m=>['ignored_threat','allowed_mate','allowed_tactic','hung_moved'].includes(m.theme)],
    ['No low-clock mistake in games with recorded time pressure','Save time for forcing positions. New analysis with clock data is required.',m=>m.low_time],
    ['No endgame error in games with recorded endings','Check king activity before pushing pawns.',m=>m.phase==='endgame'],
    ['Won after reaching 80% estimated win chance on your turn','Check counterplay before trading.',m=>m.kind==='mistake'],
    ['No opening error in games with named openings','Review the first move where your position slipped.',m=>m.phase==='opening']
  ];
  const recent = games.slice(0,30).map(g=>({g,stats:signals([g])}));
  current.forEach((x,i)=>{
    const [rule,tip,match]=rules[i];
    const prior=past[i];
    const row=document.createElement('details');
    const change=x.n && prior.n ? x.score-prior.score : null;
    row.innerHTML=`<summary><span>${i+1} · ${names[i]}${x.n?'<small class="soft">'+x.n+' game'+(x.n===1?'':'s')+'</small>':''}</span><strong>${x.n?x.score+'%':'No data'}</strong></summary>
      ${x.n?`<progress aria-label="${names[i]}" value="${x.score}" max="100"></progress>`:''}
      <p>${rule}.</p>
      <p class="soft small">${x.n?x.n+' eligible games · 95% range '+x.low+'–'+x.high+'%':'No eligible games yet.'}
      ${change===null?'':' Previous group · '+prior.score+'% in '+prior.n+' games ('+(change>0?'+':'')+change+' percentage points).'}</p>
      <p><b>Try this</b> · ${tip}</p>`;
    if (x.n) row.querySelector('summary').style.setProperty('--score',x.score+'%');
    for (const {g,stats} of recent) {
      const result=stats[i];
      if (!result.n || result.score) continue;
      const example=g.moments?.find(m=>m.kind==='mistake' && match(m));
      if (!example) continue;
      const btn=document.createElement('button');
      btn.className='btn';
      btn.textContent='Review a related mistake · move '+(1+Math.floor(example.ply/2));
      btn.onclick=()=>showExample(example.id);
      row.append(btn);
      break;
    }
    box.querySelector('.signals').append(row);
  });
  view.append(box);
}

const values = {p:1,n:3,b:3,r:5,q:9,k:100};
const enemy = color => color==='w'?'b':'w';
export function highlights(c,mode,me) {
  const marks = new Map();
  const guard = new Map();
  for (const s of SQUARES) {
    const p = c.get(s);
    const ours = c.attackers(s,me), theirs = c.attackers(s,enemy(me));
    if (mode==='Control' && (ours.length || theirs.length))
      marks.set(s,ours.length===theirs.length?'gold':ours.length>theirs.length?'mint':'red');
    if (mode==='Weak squares' && theirs.length && !ours.some(a=>c.get(a).type==='p') && !p)
      marks.set(s,'red');
    if (!p) continue;
    const attackers = c.attackers(s,enemy(p.color)), defenders = c.attackers(s,p.color);
    if (p.type==='k' && mode==='King danger') {
      for (const t of SQUARES) if (Math.abs(t.charCodeAt(0)-s.charCodeAt(0))<=1 &&
        Math.abs(t[1]-s[1])<=1 && c.isAttacked(t,enemy(p.color))) marks.set(t,'red');
    }
    if (attackers.length && p.type!=='k') {
      if (mode==='Hanging' && !defenders.length) marks.set(s,'red');
      if (mode==='Overload' && defenders.length===1) {
        const d = defenders[0];
        if (guard.has(d)) marks.set(d,'gold');
        guard.set(d,s);
      }
    }
    if (mode!=='Pins & skewers') continue;
    for (const a of attackers) {
      if (!'brq'.includes(c.get(a).type)) continue;
      const dx = Math.sign(s.charCodeAt(0)-a.charCodeAt(0)), dy = Math.sign(s[1]-a[1]);
      let x=s.charCodeAt(0)+dx, y=Number(s[1])+dy;
      while(x>=97 && x<=104 && y>=1 && y<=8) {
        const t = String.fromCharCode(x)+y, rear=c.get(t);
        if (rear) {
          if (rear.color===p.color && values[p.type]!==values[rear.type]) {
            marks.set(s,values[p.type]<values[rear.type]?'gold':'red');
            marks.set(t,'mint');
          }
          break;
        }
        x+=dx; y+=dy;
      }
    }
  }
  return marks;
}

export function lenses(board) {
  const notes = {
    Off:'', Control:'Solid favors you, dashed favors them, double means equal control.',
    Hanging:'Attacked pieces without a defender.',
    'Pins & skewers':'Double borders show possible pins, dashed borders show skewers. Solid marks the piece behind.',
    Overload:'Sole defenders of multiple attacked pieces.',
    'King danger':'Enemy attacks in each king’s neighborhood.',
    'Weak squares':'Empty squares they attack that your pawns do not defend.'
  };
  const box=document.createElement('div');
  box.innerHTML='<label>Board overlay <select>'+Object.keys(notes).map(n=>'<option>'+n+'</option>').join('')+'</select></label><p class="small soft"></p>';
  const controls=board.el.nextElementSibling;
  (controls?.classList.contains('lineplay') ? controls : board.el).after(box);
  const select=box.querySelector('select');
  board.onDraw=()=>{
    if (select.value==='Off') return;
    for (const [s,color] of highlights(board.chess,select.value,board.orientation))
      board.el.querySelector('[data-square="'+s+'"]').classList.add('lens-'+color);
  };
  select.onchange=()=>{
    box.lastChild.textContent=notes[select.value] && notes[select.value]+' Geometric hints only. Check legal replies.';
    board.draw();
  };
}

export function compare(el,f,asked,testMove) {
  const box=document.createElement('details');
  box.className='card lab';
  box.innerHTML=`<summary>Compare continuations</summary>
    <p class="small soft">Choose a move on the third board at the start. After each first move, Stockfish projects the replies.</p>
    <div class="trio"></div><div class="row"><button class="btn">Reset</button><button class="btn">Back</button><button class="btn">Play</button><button class="btn">Next</button></div>
    <p role="status"></p>`;
  el.querySelector('.coach').before(box);
  const lines=[
    {line:[f.played.move,...f.played.replyLine],winChance:f.played.winChanceAfter},
    {line:f.best.line,winChance:f.winChanceBefore},
    [...asked,...(f.alternatives||[])].find(a=>![f.best.move,f.played.move].includes(a.move)) || {line:[]}
  ];
  let ply=0, timer, request=0;
  const [reset,back,play,next]=box.querySelectorAll('button');
  const status=box.lastElementChild;
  const stop=()=>{ clearInterval(timer); timer=null; play.textContent='Play'; };
  const choose=async mv=>{
    if (ply || timer) return;
    const id=++request;
    status.textContent='Evaluating '+mv.san+'…';
    try {
      const result=await testMove(f,mv.san);
      if (request!==id) return;
      lines[2]=result;
      status.textContent='';
      stop(); paint(0);
    } catch (err) { if (request===id) status.textContent=err.message; }
  };
  const boards=['Played','Best','Candidate'].map((name,i)=>{
    const cell=document.createElement('div');
    cell.innerHTML='<strong>'+name+'</strong><div></div><small></small>';
    box.querySelector('.trio').append(cell);
    return new Board(cell.children[1],{orientation:f.you[0],onMove:i===2?choose:null});
  });
  function paint(n) {
    ply=n;
    boards.forEach((b,i)=>{
      const c=new Chess(f.fen), {line,winChance}=lines[i];
      let mv;
      for (const san of line.slice(0,n)) mv=c.move(san);
      const arrow=!n && line.length ? c.move(line[0]) : null;
      if (arrow) c.undo();
      if (i===2) b.onMove=n?null:choose;
      b.show(c.fen(),{savedWin:!mv?f.winChanceBefore:n===1?winChance:undefined,marks:mv?{[mv.from]:'last',[mv.to]:'last'}:{},
        arrows:arrow?[{uci:arrow.from+arrow.to,tone:i===0?'bad':'good'}]:[]});
      b.el.nextElementSibling.textContent=line.length ?
        line[0]+(mv?' / '+mv.san:'')+(n>=line.length?' · end':''):'Try a move';
    });
    back.disabled=!n;
    next.disabled=lines.every(l=>l.line.length<=n);
    if (next.disabled) stop();
  }
  reset.onclick=()=>{stop();paint(0);};
  back.onclick=()=>{stop();paint(ply-1);};
  next.onclick=()=>{stop();paint(ply+1);};
  play.onclick=()=>{
    if (timer) return stop();
    if (next.disabled) paint(0);
    play.textContent='Pause';
    timer=setInterval(()=>box.isConnected && box.open?paint(ply+1):stop(),950);
  };
  box.ontoggle=()=>{if(!box.open) stop();};
  paint(0);
}
