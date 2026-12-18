import { THEMES } from './analyze.js';
import { scoreRange } from './insights.js';

const dayKey = t => new Date(t).toDateString();
export function activity(attempts, now = new Date()) {
  const counts = new Map();
  for (const a of attempts) counts.set(dayKey(a.at), (counts.get(dayKey(a.at)) || 0) + 1);
  const date = offset => new Date(now.getFullYear(), now.getMonth(), now.getDate()+offset);
  const start = date(-((now.getDay()+6)%7));
  const prior = date(-((now.getDay()+6)%7)-7);
  const thisWeek = attempts.filter(a=>a.at>=start);
  const lastWeek = attempts.filter(a=>a.at>=prior && a.at<start);
  let streak = 0;
  const end = counts.has(dayKey(now)) ? 0 : -1;
  while (counts.has(dayKey(date(end-streak)))) streak++;
  const days = Array.from({length:28},(_,i)=>{
    const d = date(i-27);
    return {date:d, count:counts.get(dayKey(d)) || 0};
  });
  return {thisWeek,lastWeek,streak,days};
}

const solved = list => list.filter(a=>a.failed_step==='none').length;
export function report(state) {
  const {thisWeek,lastWeek,streak,days} = activity(state.attempts);
  const mastered = state.moments.filter(m=>m.streak>=3).length;
  const target = [1,5,10,25,50,100].find(x=>x>mastered);
  return `<section class="card"><h2>This week</h2>
    <div class="scores"><div><b>${thisWeek.length ? solved(thisWeek)+'/'+thisWeek.length : '—'}</b>Solved</div><div><b>${streak}</b>Days in a row</div><div><b>${mastered}</b>Retained</div></div>
    <p class="small soft">${lastWeek.length ? 'Last week you solved '+solved(lastWeek)+' of '+lastWeek.length+' attempts.' : 'Weekly comparisons appear after your first week.'} A position counts as retained after three consecutive solves.</p>
    ${target ? '<label>Next milestone · '+target+' retained<progress value="'+mastered+'" max="'+target+'"></progress></label>' : '<strong>100 positions retained!</strong>'}
    <details><summary>Practice calendar · last 28 days</summary><div class="calendar">
    ${days.map(d=>`<button data-day="${d.date.getTime()}" aria-label="${dayKey(d.date)}, ${d.count} attempts" class="${d.count?'active':''}">${d.date.getDate()}</button>`).join('')}</div>
    <p role="status" id="dayNote">Select a day to see your results.</p></details>
    ${state.attempts.length>=300?'<small>Activity reflects the last 300 attempts.</small>':''}</section>`;
}

export function transfer(state, theme) {
  const ids = new Set(state.moments.filter(m=>m.theme===theme).map(m=>m.id));
  const times = state.attempts.filter(a=>ids.has(a.moment_id)).map(a=>a.at);
  for(const m of state.moments) if(m.theme===theme && m.firstPractice) times.push(m.firstPractice);
  if (!times.length) return '<p class="soft">Practice this theme to start comparing later games.</p>';
  const since = Math.min(...times);
  const games = state.games.filter(g=>g.analyzed_at && !g.summary?.error && g.played_at).sort((a,b)=>a.played_at-b.played_at);
  const before = games.filter(g=>g.played_at<since).slice(-20);
  const after = games.filter(g=>g.played_at>since).slice(-20);
  const hits = list => list.filter(g=>g.moments?.some(m=>m.theme===theme)).length;
  if (!before.length || !after.length) return '<p class="soft">Analyze games from both before and after your first saved drill to compare this pattern.</p>';
  const rate=list=>Math.round(100*hits(list)/list.length);
  const delta=rate(after)-rate(before);
  const early=Math.min(before.length,after.length)<10;
  return `<p><strong>Since ${new Date(since).toLocaleDateString()}</strong></p>
    <div class="trend">${[before,after].map((list,i)=>`<div>${i?'After':'Before'} · ${rate(list)}%<progress max="100" value="${rate(list)}" aria-label="${i?'After':'Before'} practice"></progress><small>appeared in ${hits(list)} of ${list.length} games</small></div>`).join('')}</div>
    <small>${early?'Early results. Aim for 10 games on each side.':delta===0?'Same rate in both groups.':Math.abs(delta)+' percentage points '+(delta<0?'less':'more')+' frequent.'} Up to 20 games per group. Opponents and formats can affect the result.</small>`;
}

export function breakdown(games,esc) {
  const groups = new Map();
  for (const g of games) {
    const key = g.time_class || 'Unknown';
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(g);
  }
  return `<section class="card"><h2>By time control</h2><p class="small soft">Game score counts a win as one point and a draw as half. Open a row for the results.</p>
    ${[...groups].map(([name,list])=>{
      const wins=list.filter(g=>g.result==='win').length, draws=list.filter(g=>g.result==='draw').length;
      const {score}=scoreRange(wins,draws,list.length);
      return `<details><summary>${esc(name)} · ${score}% · ${list.length} games</summary><progress max="100" value="${score}" aria-label="Game score"></progress>
        <p>${wins} wins · ${draws} draws · ${list.length-wins-draws} losses</p></details>`;
    }).join('')}</section>`;
}
