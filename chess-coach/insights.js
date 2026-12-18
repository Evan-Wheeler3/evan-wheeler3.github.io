// Turns analysed games into habits, endgame records and a training session.
import { THEMES } from './analyze.js';

// 95% range for a score, so ten games don't get to look like a hundred.
export function scoreRange(wins, draws, total) {
  if (!total) return null;
  const p = (wins + draws / 2) / total, z = 1.96, d = 1 + (z * z) / total;
  const mid = (p + (z * z) / (2 * total)) / d;
  const half = (z * Math.sqrt((p * (1 - p)) / total + (z * z) / (4 * total * total))) / d;
  return { score: Math.round(p * 100), low: Math.round((mid - half) * 100), high: Math.round((mid + half) * 100) };
}

export function habits(games, moments) {
  const done = games.filter((g) => g.analyzed_at).sort((a, b) => b.played_at - a.played_at);
  const order = new Map(done.map((g, i) => [g.id, i]));
  const window = Math.min(30, Math.floor(done.length / 2));
  const by = {};
  for (const m of moments) {
    if (m.kind !== 'mistake' || !order.has(m.game_id)) continue;
    const h = (by[m.theme] ||= { theme: m.theme, ...THEMES[m.theme], count: 0, cost: 0, lowTime: 0, recent: 0, before: 0, games: new Set(), ids: [] });
    h.count++; h.cost += m.win_loss; h.lowTime += m.low_time; h.games.add(m.game_id); h.ids.push(m.id);
    const at = order.get(m.game_id);
    if (at < window) h.recent++; else if (at < window * 2) h.before++;
  }
  return Object.values(by).map((h) => ({
    ...h, games: h.games.size, costPerGame: h.cost / done.length,
    // Only call a trend when there are enough games and the change is bigger than noise.
    trend: window < 10 ? null : {
      window, recent: h.recent, before: h.before,
      clear: Math.abs(h.recent - h.before) > 1.96 * Math.sqrt(Math.max(1, h.recent + h.before)),
    },
  })).sort((a, b) => b.cost - a.cost);
}

export function endgameTable(games, { levelOnly }) {
  const by = {};
  for (const g of games) for (const e of g.summary?.endgames || []) {
    if (levelOnly && (e.start < 40 || e.start > 60)) continue;
    const r = (by[e.sig] ||= { sig: e.sig, win: 0, draw: 0, loss: 0, total: 0 });
    r[g.result]++; r.total++;
  }
  return Object.values(by).map((r) => ({ ...r, range: scoreRange(r.win, r.draw, r.total) })).sort((a, b) => b.total - a.total);
}

export function openingTable(games) {
  const by = {};
  for (const g of games) {
    if (!g.opening) continue;
    const name = g.opening.trim();
    const r = (by[g.color + name] ||= { name, color: g.color, win: 0, draw: 0, loss: 0, total: 0 });
    r[g.result]++; r.total++;
  }
  return Object.values(by).filter((r) => r.total >= 3).map((r) => ({ ...r, range: scoreRange(r.win, r.draw, r.total) })).sort((a, b) => b.total - a.total);
}

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// About half on the focus, some other mistakes, and at least one you got right,
// so you can't assume there's always a trick to find.
export function session(moments, focus, size = 6) {
  const now = Date.now();
  const due = moments.filter((m) => m.due_at <= now);
  const rank = (a,b)=>Number(!!b.lastMiss)-Number(!!a.lastMiss) ||
    Number(b.due_at>0)-Number(a.due_at>0) || (a.streak||0)-(b.streak||0) ||
    a.due_at-b.due_at || b.win_loss-a.win_loss;
  const isFocus = (m) => focus && (focus.theme ? m.theme === focus.theme : m.material === focus.material);
  const mistakes = due.filter((m) => m.kind === 'mistake');
  const focused = mistakes.filter(isFocus).sort(rank);
  const rest = mistakes.filter((m) => !isFocus(m)).sort(rank);
  const controls = shuffle(due.filter((m) => m.kind === 'control'));
  const limit = Math.min(size, due.length);
  const pick = focused.splice(0, Math.ceil(limit / 2));
  if (limit > 1) pick.push(...controls.splice(0, Math.round(limit / 6) || 1));
  for (const pool of [rest, focused, controls]) pick.push(...pool.slice(0, limit - pick.length));
  return shuffle(pick).map(m => m.id);
}

export function library(moments, now = Date.now()) {
  const fresh = moments.filter(m => !m.due_at).length;
  const review = moments.filter(m => m.due_at > 0 && m.due_at <= now).length;
  const mastered = moments.filter(m => m.streak >= 3).length;
  return { fresh, review, mastered, ready: fresh + review };
}

// A game lesson never borrows puzzles from another game. Keep reviews distinct
// from extra practice so replaying a familiar answer cannot increase mastery.
export function gameLesson(game, now=Date.now()) {
  const ranked = [...(game.moments || [])].sort((a,b)=>
    Number(a.kind==='control')-Number(b.kind==='control') || b.win_loss-a.win_loss || a.ply-b.ply);
  const ready = ranked.filter(m=>!m.due_at || m.due_at<=now);
  const pool = ready.length ? ready : ranked;
  return {ids:pool.slice(0,3).map(m=>m.id), remaining:Math.max(0,ready.length-3),
    repeat:!ready.length && !!ranked.length};
}

export function earlierPattern(games,game,theme) {
  const earlier=games.filter(g=>g.analyzed_at && !g.summary?.error && g.played_at && g.played_at<game.played_at && g.time_class===game.time_class).slice(0,10);
  return {total:earlier.length,hits:earlier.filter(g=>g.moments?.some(m=>m.kind==='mistake' && m.theme===theme)).length};
}

// Recent games and drill results matter more than the lifetime number of mistakes.
export function priorities(state,now=Date.now()){
  const recent=state.games.filter(g=>g.analyzed_at&&!g.summary?.error)
    .sort((a,b)=>b.played_at-a.played_at).slice(0,20);
  const byId=new Map(state.moments.map(m=>[m.id,m]));
  return habits(state.games,state.moments).map(h=>{
    const items=h.ids.map(id=>byId.get(id));
    const tries=state.attempts.filter(a=>byId.get(a.moment_id)?.theme===h.theme).slice(0,10);
    const missed=tries.filter(a=>a.failed_step!=='none').length;
    const recurring=recent.filter(g=>g.moments?.some(m=>m.theme===h.theme&&m.kind==='mistake')).length;
    const retry=items.filter(m=>m.due_at>0&&m.due_at<=now&&!m.streak).length;
    const priority=recurring*2+Math.min(3,retry)*2+(missed+1)/(tries.length+2)*6+Math.min(3,h.costPerGame/5);
    const reason=[recurring?recurring+' of your last '+recent.length+' analyzed games':null,
      tries.length?(tries.length-missed)+' of '+tries.length+' recent drills solved':null,
      retry?retry+' due after a miss':null].filter(Boolean).join(' · ');
    return {...h,priority,reason};
  }).sort((a,b)=>b.priority-a.priority);
}
