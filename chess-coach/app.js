import {trainer} from './trainer.js?v=20';
import { openingTrail, trainerLink } from './book.js?v=20';
import { explore, consequence, stamp } from './explore.js?v=20';
import { activity, report, transfer, breakdown } from './journey.js?v=20';
import { compare, lenses, profile, week, memory } from './studio.js?v=20';
import { Chess } from './lib/chess.js';
import { getEngine } from './engine.js';
import { Board } from './board.js';
import { factGrade, analyzeGame, passTurn, swing, toSan, THEMES } from './analyze.js';
import { formats, weeklyDelta, fromChessCom, fromPgn } from './importer.js';
import { open, api, backup, restore, aiKey, AI_MODEL } from './backend.js';
import { priorities, gameLesson, earlierPattern, habits, endgameTable, openingTable, session, library } from './insights.js';
import { findProblems } from './verify.js';

const $ = (sel, root = document) => root.querySelector(sel);
const view = $('#view');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
// The version comes from the ?v= number in index.html, so there's only one place to change it.
const VERSION = new URL(import.meta.url).searchParams.get('v') || 'dev';
let state = null;
let focus = null;
const toast = (msg) => { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 4500); };

const enc = encodeURIComponent;
const config = () => ({username:'',aliases:[],...state.settings});
let all, filter='all', syncError='', lastSync=0;
const formatName=t=>({all:'All',rapid:'Rapid',blitz:'Blitz',bullet:'Bullet',daily:'Daily',classical:'Classical',unknown:'Other'})[t] || 'Other';
function applyFilter() {
  if(filter==='all') {state=all; return;}
  const games=all.games.filter(g=>(g.time_class||'unknown')===filter);
  const moments=games.flatMap(g=>g.moments||[]);
  const ids=new Set(moments.map(m=>m.id));
  state={...all,games,moments,attempts:all.attempts.filter(a=>ids.has(a.moment_id))};
}
async function refresh() { all=await api('GET','state'); applyFilter(); }
function filters() {
  const types=new Set(['all',...formats,...all.games.map(g=>g.time_class||'unknown')]);
  return `<div class="filters" role="group" aria-label="Game format">${[...types].map(t=>`<button data-format="${esc(t)}" aria-pressed="${t===filter}">${esc(formatName(t))}</button>`).join('')}</div>`;
}
function switchFormat(type) {
  filter=type;
  focus=null;
  page=0;
  applyFilter();
  render();
}
const drawer=$('#drawer');
$('#menu').onclick=()=>drawer.showModal();
$('#closeMenu').onclick=()=>drawer.close();
drawer.onclick=e=>{
  const link=e.target.closest('a');
  if(link || e.target===drawer) drawer.close();
  if(link && link.hash===location.hash && !view.querySelector('.busy')) render();
};
view.addEventListener('click',e=>{
  const control=e.target.closest('[data-format]');
  if (control) {e.stopImmediatePropagation();switchFormat(control.dataset.format);}
});
view.addEventListener('toggle',e=>{
  if(e.target.matches('details.fold[open]')) {
    for(const d of view.querySelectorAll('details.fold[open]')) if(d!==e.target && !d.contains(e.target)) d.open=false;
  }
},true);
function fold(node,title,open=false) {
  if (!node) return;
  const d=document.createElement('details');
  d.className='fold';
  const summary=document.createElement('summary');
  summary.textContent=title;
  node.before(d);
  d.append(summary,node);
  d.open=open;
}

// ---------- Start-up and navigation ----------

function firstRun(){
 const back=location.hash==='#return';
 const ready=location.hash==='#ready' && all.games.length;
 const img='knight-192.png';
 view.innerHTML=`<section class="first">
 <img width="84" height="84" alt="" src="${img}">
 ${ready?`<h1>Your games are ready</h1><p>We found ${plural(all.games.length,'game')}. Pick one to replay it, then try a different move on the board.</p>
 <a class="btn main" href="#games">Explore my games →</a><a class="link" href="#home">Go to home</a>`:
 back?`<h1>Welcome back</h1>
<p>Restore games and practice progress from a Chess Coach backup (.json).</p><button class="btn main" id="choose">Choose backup file</button><input hidden type="file" accept=".json,application/json" id="restore">
 <p class="small">Your Chess.com username can reload public games, but only a backup restores practice progress.</p>
 <a class="link" href="#home">← Use my username</a>`:
 `<h1>Welcome to Chess Coach</h1>
 <p>Turn every game you play into a personalized training session.</p>
 <form id="guest">
 <label for="player">Chess.com username</label>
 <input id="player" type="text" required maxlength="50" autocapitalize="none" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Your username">
 <small>We’ll find your recent games. No password needed.</small>
 <button class="btn main">Find my games →</button>
 </form>
 <a class="link" href="#return">Returning user?</a>
 <details><summary>Have a PGN instead?</summary><form id="pgnStart"><label>Your name in the game<input required id="pgnName" type="text"></label><input required aria-label="PGN file" type="file" id="pgnFile"><button class="btn">Import games</button></form></details>`}
 <div role="status" aria-live="polite"></div></section>`;
 const status=$('[role=status]',view);
 if(ready)return;
 if(back){
   
   $('#choose').onclick=()=>$('#restore').click();
   $('#restore').onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    e.target.value='';
    try{
     const raw=await file.text();
     const b=JSON.parse(raw);
     if(!b.docs||!Object.keys(b.docs).length)throw Error();
     await restore(raw);
     history.replaceState(null,'','#home');location.reload();
    }catch{status.textContent='Could not restore. Choose a valid Chess Coach JSON backup.'}
   };
   return;
 }
 
 const submit=async e=>{
  e.preventDefault();
  const form=e.currentTarget, pgn=form.id==='pgnStart';
  const name=$(pgn?'#pgnName':'#player').value.trim();
  if(!name||(!pgn&&!/^[a-z0-9_-]{2,50}$/i.test(name))){status.textContent='Enter your player name. For Chess.com, use just the username.';return;}
  const panel=form.closest('.first');
  panel.querySelectorAll('button').forEach(b=>b.disabled=true);
  status.textContent=pgn?'Reading games…':'Looking up your games…';
  try{
   const result=pgn?await fromPgn(await $('#pgnFile').files[0].text(),[name]):
    await fromChessCom(name.toLowerCase(),{known:new Set()},n=>status.textContent='Found '+plural(n,'game')+'…');
   if(!panel.isConnected)return;
   const games=pgn?result.games:result.found;
   if(!games.length)throw Error(pgn?'No games matched that player name.':'No recent bullet, blitz or rapid games found. Check your username or import a PGN.');
   await save(games);
   await api('PUT','settings',pgn?{aliases:[name]}:{username:name,profile:result.profile,syncGap:!!result.missed});
   await refresh();
   history.replaceState(null,'','#ready');render();
   view.focus();window.scrollTo(0,0);
  }catch(err){status.textContent=err instanceof TypeError?'Could not connect. Check your network and try again.':err.message}
  finally{panel.querySelectorAll('button').forEach(b=>b.disabled=false)}
 };
 $('#guest').onsubmit=$('#pgnStart').onsubmit=submit;
}

async function start() {
  try {
    const { saved } = await open();
    await refresh();
    if (!saved) toast('Storage isn\'t available here, so progress won\'t be saved.');
  } catch (err) {
    view.innerHTML = `<h1>Couldn't open your games</h1><p>${esc(err.message)}</p><button class="btn main">Try again</button>`;
    $('button', view).onclick = () => { view.innerHTML = '<p class="soft">Opening your games…</p>'; start(); };
    return;
  }
  $('#tabs').hidden = false;
  if (!screens[location.hash.slice(1).split('/')[0]] && location.hash!=='#return') history.replaceState(null, '', '#home');
  render();
  checkRelease();
  if (config().username) sync({ quiet: true });
}

let openGame = null;
let resumeOpening=null;
function openings(){
 const progress=config().openingProgress||{};
 trainer(view,{esc,progress,back:!!openGame,save:async(path,entry)=>{
   progress[path]=entry;
   try{await api('PUT','settings',{openingProgress:progress});await refresh()}
   catch{toast('Could not save opening practice.')}
 }});
}
const screens = { openings, lesson, home, coach, train: trainHome, insights, games: gameList, game: gameReview, setup };
function render() {
  if (!state) return;
  const name = location.hash.slice(1).split('/')[0];
  document.documentElement.dataset.theme = state.settings.theme || 'dark';
  const fresh=!all.games.length && !all.attempts.length && !config().username;
  const guided=(fresh && name!=='openings') || (name==='ready' && all.games.length);
  $('#menu').hidden=guided;
  if(guided){
    view.onclick=view.onchange=null;
    return firstRun();
  }
  const screen = screens[name] || home;
  for (const a of document.querySelectorAll('#tabs a, .mast a')) {
    const on = a.hash === `#${name === 'game' ? 'games' : name}`;
    on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  }
  view.onclick = view.onchange = null;
  if(screen===lesson) {
    lesson().catch(err=>{
      if(location.hash==='#lesson') view.innerHTML=`<p>${esc(err.message)}</p><a href="#games">Back to games</a>`;
    });
  } else screen(openGame);
}
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); view.focus({ preventScroll: true }); });

// ---------- Importing ----------

let syncing = false;
async function sync({ quiet = false } = {}) {
  if (syncing) return;
  syncing = true;
  const c=config();
  lastSync=Date.now();
  const control=$('#syncNow');
  if(control) {control.disabled=true;control.textContent='Syncing…';}
  try {
    const user=c.username.trim().toLowerCase();
    const full=c.profile?.user!==user || !!c.syncGap || !quiet;
    const {found,missed,profile}=await fromChessCom(user,{known:new Set(all.games.map(g=>g.id)),full,previous:c.profile});
    if(config().username.trim().toLowerCase()!==user) return;
    const added=await save(found);
    await api('PUT','settings',{profile,syncGap:!!missed});
    await refresh();
    syncError=missed?'Some months could not load. Retry sync.':'';
    if(!quiet || added) toast(syncError || (added ? 'Added '+plural(added,'game') : 'Games up to date'));
    if (location.hash==='#home' || (added && location.hash!=='#setup')) rerenderIfIdle();
  } catch(err) {
    syncError=err instanceof TypeError?'Could not reach Chess.com.':err.message;
    if(!quiet) toast(syncError);
    if(location.hash==='#home') rerenderIfIdle();
  } finally {
    syncing=false;
    if(control?.isConnected) {control.disabled=false;control.textContent='Sync ↻';}
  }
}
function resumeSync() {
  if (!document.hidden && state && config().username && Date.now()-lastSync>60000) sync({quiet:true});
}
document.addEventListener('visibilitychange',resumeSync);
window.addEventListener('pageshow',resumeSync);
window.addEventListener('online',resumeSync);

async function save(games) {
  let added = 0;
  for (let i = 0; i < games.length; i += 25) added += (await api('POST', 'games', { games: games.slice(i, i + 25) })).added;
  if (added) await refresh();
  return added;
}

// Don't redraw under someone who is mid-exercise or typing.
const rerenderIfIdle = () => { if (!view.querySelector('.busy,details[open]') && !/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) render(); };

// ---------- Analysis queue ----------

const job = { running: false, stop: false, done: 0, total: 0, part: 0 };
async function analyzeAll(count,onlyId=null) {
  if (job.running) return;
  const queue = onlyId ? all.games.filter(g=>g.id===onlyId && !g.moments?.length) :
    state.games.filter(g=>!g.analyzed_at).slice(0,count);
  Object.assign(job, { running: true, stop: false, done: 0, total: queue.length, part: 0 });
  let lock = null;
  try { lock = await navigator.wakeLock?.request('screen'); } catch { /* not supported */ }
  try {
    rerenderIfIdle();
    // The first queued search initializes Stockfish and retries failed startup.
    for (const g of queue) {
      if (job.stop) break;
      const game = await api('GET', `games/${enc(g.id)}`);
      let result;
      try { result = await analyzeGame(getEngine(), game, (p) => { job.part = p; paintJob(); }); }
      catch (err) { if (onlyId || err.engineFailure || err.name==='SecurityError') throw err; console.warn('Skipped a game', g.id, err); result = { summary: { error: true, endgames: [], graph: [] }, moments: [] }; }
      await api('PUT', `games/${enc(g.id)}/analysis`, result);
      job.done++; job.part = 0;
      await refresh();
      if (job.done % 5 === 0) rerenderIfIdle(); else paintJob();
    }
    toast(job.done ? `Analyzed ${plural(job.done, 'game')}` : 'Stopped');
  } catch (err) { toast(err.message); }
  job.running = false;
  lock?.release?.();
  rerenderIfIdle();
}

function paintJob() {
  const el = $('#job');
  if (!el) return;
  $('progress', el).value = (job.done + job.part) / Math.max(1, job.total);
  $('.n', el).textContent = `${job.done} of ${job.total}`;
}

function jobCard() {
  const left = state.games.filter((g) => !g.analyzed_at).length;
  if (job.running) return `<section class="card" id="job"><h2>Stockfish is reading your games</h2><progress max="1" value="${(job.done + job.part) / Math.max(1, job.total)}" aria-label="Analysis progress"></progress>
    <p class="small soft num"><span class="n">${job.done} of ${job.total}</span> done. Keep this page open with the screen on. You can train while it runs.</p><button class="btn" data-act="stop" ${job.stop ? 'disabled' : ''}>Stop</button></section>`;
  if (!left) return '';
  return `<section class="card"><h2>${plural(left, 'game')} to analyze</h2><p class="small soft">Runs on this device, newest games first. Roughly half a minute each, and finished games are saved if you stop.</p>
    <div class="row"><button class="btn main" data-act="analyze" data-n="${Math.min(20, left)}">Analyze ${Math.min(20, left)}</button>${left > 20 ? `<button class="btn" data-act="analyze" data-n="${left}">All ${left}</button>` : ''}</div></section>`;
}
function wireJob(e) {
  const act = e.target.closest('[data-act]')?.dataset;
  if (act?.act === 'analyze') { const d=e.target.closest('details'); if(d) d.open=false; analyzeAll(Number(act.n)); }
  if (act?.act === 'stop') { job.stop = true; e.target.disabled = true; toast('Stopping after this game'); }
}

// ---------- Train ----------

const TIP = {
  threat: 'after each opponent move, name their threat before you look for your own ideas.',
  search: 'before you settle on a move, run through every check and capture you have.',
  choice: 'once you like a move, picture their best reply before you play it.',
};
const STEP = { quick: 'Quick puzzle decisions', threat: 'Spotting the threat', search: 'Finding the candidate move', choice: 'Choosing between candidates' };

function sessionSize() {
  const {lengthMode = '6', customLength = 10} = state.settings;
  return lengthMode === 'all' ? Infinity : lengthMode === 'custom' ? customLength : Number(lengthMode);
}

function trainHome() {
  const list = priorities(state);
  const analyzed = state.games.filter((g) => g.analyzed_at).length;
  const dueThemes = new Set(state.moments.filter(m=>m.due_at<=Date.now()).map(m=>m.theme));
  const next = list.find(h=>dueThemes.has(h.theme)) || list[0];
  const f = focus || (next && { theme: next.theme });
  const title = f?.theme ? THEMES[f.theme].name : f?.material ? `${f.material} positions` : '';
  const {fresh,review,mastered,ready} = library(state.moments);

  const top = f?.theme && list.find((h) => h.theme === f.theme);
  const fails = {};
  for (const a of state.attempts.slice(0, 60)) if (a.failed_step !== 'none') fails[a.failed_step] = (fails[a.failed_step] || 0) + 1;
  const worst = Object.entries(fails).sort((a, b) => b[1] - a[1])[0];
  const solved = state.attempts.slice(0, 60).filter((a) => a.failed_step === 'none').length;

  view.innerHTML = !all.games.length
    ? `<h1>Bring in your games</h1><p class="soft">Enter your Chess.com username and the coach takes it from there.</p><a class="btn main" href="#setup">Add games</a>`
    : `<h1>Practice puzzles</h1>${filters()}
    <p class="soft">${analyzed} of ${state.games.length} games analyzed · ${plural(state.moments.length,'position')}</p>
    <section class="card library">
      <div class="scores"><div><b>${fresh}</b>New</div><div><b>${review}</b>Due again</div><div><b>${mastered}</b>Mastered</div></div>
      <label for="length">Session length</label>
      <select id="length">
        <option value="6">Quick · 6</option><option value="12">Standard · 12</option>
        <option value="25">Deep practice · 25</option><option value="all">Unlimited · all ready</option>
        <option value="custom">Custom</option>
      </select>
      <label id="customWrap" hidden>Number of positions<input id="custom" type="number" min="1" step="1" inputmode="numeric" required></label>
      <p id="availability" class="soft small" aria-live="polite"></p>
      <button class="btn main" data-act="go"></button>
      <details><summary>How the counts work</summary>New positions have never been attempted. Due again means a scheduled review is ready. Mastered means three correct attempts in a row and can overlap with due positions. Future reviews stay on schedule.</details>
    </section>
    ${f ? `<section class="card"><span class="eyebrow">${focus?'Your focus':'Practice focus'}</span><h2>${esc(title)}</h2>
      ${top ? `<p>${esc(top.habit)}</p><p class="small soft">${esc(top.reason)}</p>${transfer(state,top.theme)}` : ''}
      ${focus ? '<button class="link" data-act="unfocus">Reset focus</button>' : ''}</section>` : ''}
    ${jobCard()}
    <div id="weekly"></div>
    ${state.attempts.length >= 6 ? `<section class="card"><h2>Where your thinking slips</h2><p>${worst ? `Most often at <b>${STEP[worst[0]].toLowerCase()}</b> · ${worst[1]} of your last ${Math.min(60, state.attempts.length)} positions.` : 'No misses lately.'} You solved ${solved}.</p></section>` : ''}`;
  if ($('#length')) {
    for (const card of view.querySelectorAll(':scope > section.card:not(.library)')) {
      if(card.querySelector('[data-act]') && !card.querySelector('[data-act="unfocus"]')) continue;
      const h=card.querySelector('h2');
      if(h) {fold(card,h.textContent); h.remove();}
    }
    const pending=view.querySelector('[data-act="analyze"]')?.closest('section');
    if(pending && state.moments.length) fold(pending,'Analyze more games');
    if (!state.games.length) $('.library').hidden=true;
    if (!state.games.length) $('.library').before('No games in this format yet.');
    if (list.length) fold($('#weekly'),'Weekly plan');
    const length = $('#length'), custom = $('#custom'), start = $('[data-act=go]');
    length.value = state.settings.lengthMode || '6';
    custom.value = state.settings.customLength || 10;
    const update = (save = false) => {
      $('#customWrap').hidden = length.value !== 'custom';
      const valid = $('#customWrap').hidden || (custom.checkValidity() && Number.isSafeInteger(custom.valueAsNumber));
      start.disabled = !ready || !valid;
      if (!valid) {
        $('#availability').textContent = 'Enter a whole number of at least 1.';
        start.textContent = 'Start training';
        return;
      }
      if (save) {
        const change = {lengthMode:length.value, customLength:custom.valueAsNumber || 10};
        Object.assign(state.settings, change);
        api('PUT','settings',change).catch(err=>toast(err.message));
      }
      const n = Math.min(sessionSize(),ready);
      $('#availability').textContent = ready ? n+' of '+ready+' ready now' : 'No new or due positions right now.';
      start.textContent = ready ? 'Start · '+plural(n,'position') : 'Nothing due';
      $('#weekly').replaceChildren();
      if (list.length) week($('#weekly'), state, list, runSession, sessionSize());
    };
    length.onchange = custom.oninput = () => update(true);
    update();
  }
  view.insertAdjacentHTML('beforeend', `<p class="version">v${esc(VERSION)}</p>`);
  view.onclick = (e) => {
    wireJob(e);
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'unfocus') { focus = null; trainHome(); }
    if (act === 'go') runSession(session(state.moments, f, sessionSize()), f);
  };
}

async function runSession(ids, target = null) {
  view.onclick = null;
  const results = [];
  const route = location.hash;
  for (let i = 0; i < ids.length; i++) {
    view.innerHTML = '<p class="busy soft">Setting up the board…</p>';
    let m;
    try { m = await api('GET', `moments/${enc(ids[i])}`); } catch (err) { toast(err.message); return render(); }
    if (location.hash !== route) return;
    const r = await exercise(m, i + 1, ids.length);
    if (!r) { await refresh().catch(() => {}); return render(); }
    results.push(r);
  }
  await refresh().catch(() => {});
  const more = session(state.moments, target, sessionSize());
  const ok = results.filter((r) => r === 'none').length;
  const missed = [...new Set(results.filter((r) => r !== 'none'))];
  view.innerHTML = `<h1>${ok} of ${results.length} solved</h1>
    <p>${missed.length ? `You slipped at ${missed.map((s) => STEP[s].toLowerCase()).join(' and ')}. Those positions come back tomorrow.` : 'Every step held up. These come back at longer gaps.'}</p>
    <p class="soft">In your next game, try just one thing: ${TIP[['threat', 'search', 'choice'].sort((a, b) => results.filter((r) => r === b).length - results.filter((r) => r === a).length)[0]]}</p>
    ${more.length ? `<button class="btn main" id="continue">Continue training · ${more.length}</button>` : '<p>All caught up for now.</p>'}
    <a class="btn" href="#train" data-home>Back to training</a>`;
  if (more.length) $('#continue').onclick = () => runSession(more,target);
  view.onclick = (e) => { if (e.target.closest('[data-home]')) { e.preventDefault(); location.hash === '#train' ? render() : (location.hash = '#train'); } };
  window.scrollTo(0, 0);
}

// One position: threat, candidates, choice, then the reveal. Resolves to the step that failed, or null if you quit.
function exercise(m, n, total, lessonMode=null) {
  let quick=!!lessonMode;
  const f = m.facts;
  const color = f.you[0];
  const ctx = { threatOk: true, threatGuess: null, candidates: [], plan: '' };
  const last = f.opponentLastUci ? { [f.opponentLastUci.slice(0, 2)]: 'last', [f.opponentLastUci.slice(2, 4)]: 'last' } : {};
  const passed = passTurn(f.fen);

  return new Promise((resolve) => {
    let cancelled = false;
    const leave = () => { cancelled = true; window.removeEventListener('hashchange', leave); resolve(null); };
    window.addEventListener('hashchange', leave);
    const finish = (v) => { window.removeEventListener('hashchange', leave); resolve(v); };

    const frame = (step, title, text, controls) => {
      view.innerHTML = `<div class="busy"><p class="small soft num">Position ${n} of ${total}. You're ${f.you}.</p>
        <ol class="steps" aria-label="Step ${step} of 3">${[1, 2, 3].map((s) => `<li class="${s < step ? 'done' : s === step ? 'now' : ''}"></li>`).join('')}</ol>
        <h1>${title}</h1><p class="soft">${text}</p><div id="board"></div>${controls}</div>`;
      window.scrollTo(0, 0);
    };

    const askThreat = () => {
      if (!passed) return askCandidates();
      frame(1, 'What do they want to do?', `Imagine it's their move again. ${f.opponentLastMove ? `They just played ${esc(f.opponentLastMove)}. ` : ''}Play the move you'd worry about.`,
        '<button class="btn" data-none>Nothing serious</button>');
      const board = new Board($('#board'), { orientation: color, onMove: (mv) => {
        ctx.threatGuess = mv;
        ctx.threatOk = !f.threat || mv.from + mv.to + (mv.promotion || '') === f.threat.uci;
        askCandidates();
      } });
      board.show(passed, { marks: last });
      $('[data-none]').onclick = () => { ctx.threatOk = !f.threat; askCandidates(); };
    };

    const askCandidates = () => {
      frame(2, 'What could you play?', `${f.inCheck ? 'You\'re in check. ' : ''}Play up to three moves worth considering. Look at checks, captures and attacks first.`,
        '<div class="chips" aria-live="polite"></div><button class="btn main" data-next disabled>Compare them</button>');
      const paint = () => {
        $('.chips').innerHTML = ctx.candidates.length ? ctx.candidates.map((c) => `<button class="chip" data-drop="${esc(c.san)}" aria-label="Remove ${esc(c.san)}">${esc(c.san)} ×</button>`).join('') : '<span class="soft small">Your moves appear here.</span>';
        $('[data-next]').disabled = !ctx.candidates.length;
      };
      const board = new Board($('#board'), { orientation: color, onMove: (mv) => {
        if (ctx.candidates.some((c) => c.san === mv.san)) return;
        if (ctx.candidates.length === 3) return toast('Three is plenty. Tap one to remove it.');
        ctx.candidates.push(mv); paint();
      } });
      board.show(f.fen, { savedWin:f.winChanceBefore, marks: last });
      $('.chips').onclick = (e) => { const s = e.target.closest('[data-drop]')?.dataset.drop; if (s) { ctx.candidates = ctx.candidates.filter((c) => c.san !== s); paint(); } };
      $('[data-next]').onclick = askChoice;
      paint();
    };

    const askChoice = () => {
      let chosen = ctx.candidates.length === 1 ? ctx.candidates[0] : null;
      frame(3, 'Which one, and why?', 'For each move, picture their best reply. Then commit.',
        `<div class="chips">${ctx.candidates.map((c) => `<button class="chip" data-san="${esc(c.san)}" aria-pressed="${c === chosen}">${esc(c.san)}</button>`).join('')}</div>
        <label for="plan">Your idea <span class="soft small">(optional, ask for feedback in Coach)</span></label><textarea id="plan" maxlength="500" placeholder="I want to…"></textarea>
        <div class="row"><button class="btn" data-back>Back</button><button class="btn main" data-commit ${chosen ? '' : 'disabled'}>Commit</button></div>`);
      const board = new Board($('#board'), { orientation: color });
      const paint = () => board.show(f.fen, { savedWin:f.winChanceBefore, marks: last, arrows: chosen ? [{ uci: chosen.from + chosen.to, tone: 'good' }] : [] });
      paint();
      $('.chips').onclick = (e) => {
        const b = e.target.closest('[data-san]');
        if (!b) return;
        chosen = ctx.candidates.find((c) => c.san === b.dataset.san);
        for (const x of view.querySelectorAll('[data-san]')) x.setAttribute('aria-pressed', x === b);
        $('[data-commit]').disabled = false; paint();
      };
      $('[data-back]').onclick = askCandidates;
      $('[data-commit]').onclick = async (e) => {
        e.target.disabled = true; e.target.textContent = 'Checking…';
        ctx.plan = $('#plan').value.trim(); ctx.chosen = chosen;
        try { await judge(); } catch (err) { toast(err.message); e.target.disabled = false; e.target.textContent = 'Commit'; }
      };
    };

    const judge = async () => {
      // Any move within 5 points of the best counts: chess often has more than one good answer.
      const tested = [];
      for (const c of ctx.candidates) tested.push(await testMove(f, c.san));
      const good = (t) => f.winChanceBefore - t.winChance <= 5;
      const pick = tested.find((t) => t.move === ctx.chosen.san);
      const failed = good(pick) ? 'none' : quick ? 'quick' : f.threat && !ctx.threatOk ? 'threat' : tested.some(good) ? 'choice' : 'search';
      if (cancelled) return;
      const prior={practiceCount:m.practiceCount,solveCount:m.solveCount,lastMiss:m.lastMiss};
      const saved = lessonMode?.repeat ? null : await api('POST', 'attempts', { moment_id: m.id, failed_step: failed, move: ctx.chosen.san, plan: ctx.plan });
      if (!cancelled) reveal(failed, pick, tested, good, saved, prior);
    };

    const reveal = (failed, pick, tested, good, saved, prior) => {
      const ok = failed === 'none';
      const threatNote = f.threat
        ? `The threat was <b>${esc(f.threat.move)}</b>${f.threat.mate ? ', leading to mate' : f.threat.winsMaterial ? ', winning material' : ', a possible positional threat'}. ${ctx.threatOk ? 'You saw it.' : 'You missed it.'}`
        : ctx.threatGuess ? `You worried about ${esc(ctx.threatGuess.san)}, but there was no serious threat here.` : 'You were right that nothing serious was coming.';
      const why = {
        quick: pick.line[1] ? `After ${esc(pick.move)}, check their reply ${esc(pick.line[1])}.` : 'Compare the resulting position with the best line.', 
        none: `${esc(pick.move)} is ${pick.move === f.best.move ? 'the best move' : `good enough. Stockfish slightly prefers ${esc(f.best.move)}`}.`,
        threat: `${esc(pick.move)} doesn't deal with what they were about to do.`,
        choice: `You had a good move on your list (${esc(tested.filter(good).map((t) => t.move).join(', '))}) and passed it over for ${esc(pick.move)}.`,
        search: `${esc(f.best.move)} never made your list, so you couldn't have chosen it.`,
      }[failed];
      view.innerHTML = `<div class="busy"><div id="summary">${stamp(factGrade(f,pick))}<div class="verdict ${ok ? 'ok' : ''}"><h2>${ok?'Good choice · '+esc(pick.move):'Try '+esc(f.best.move)+' instead of '+esc(pick.move)}</h2>
        <p>${ok?'Best line · '+esc(f.best.line.slice(0,4).join(' ')):esc(moveStory(f,pick,'').why || why)}</p></div>
        <section class="card recap">
        ${prior.practiceCount?`<p class="small soft">Previous attempts · ${prior.solveCount} of ${prior.practiceCount} solved${prior.lastMiss?' · Last miss: '+esc(STEP[prior.lastMiss]):''}</p>`:''}<details><summary>How to spot it</summary>
        <p>${why}</p>${passed && !quick ? `<p class="small">${threatNote}</p>` : ''}
        <p>In your game you played ${esc(f.played.move)}. ${m.kind==='control'?'That move was fine.':''}</p>
        ${ok?'':'<p>Best line · '+esc(f.best.line.slice(0,4).join(' '))+'</p>'}
        <p class="rule">${esc(THEMES[m.theme].habit || 'Check their strongest reply before you commit.')}</p></details>
        <button class="btn" id="retry">Retry · score unchanged</button><div id="retryBoard"></div><p role="status" id="feedback"></p></section>
        </div><div id="detail"></div><button class="btn main" data-next>${n < total ? 'Next position' : 'Finish'}</button><p class="small soft" style="margin-top:10px">${saved?'Back in '+plural(saved.days,'day')+'.':'Extra practice · Score and review date unchanged.'}</p></div>`;
      window.scrollTo(0, 0);
      $('#retry').onclick = e => {
        e.target.disabled = true;
        const note=$('#feedback');
        note.textContent='Play the strongest move you remember.';
        const retryBoard=new Board($('#retryBoard'),{orientation:color,onMove: async mv=>{
          note.textContent='Checking…';
          retryBoard.onMove=null;
          try {
            const result=await testMove(f,mv.san);
            note.textContent=good(result)?mv.san+' works. Well done!':mv.san+' falls short. Try another move.';
          } catch(err) { note.textContent=err.message; }
          finally { retryBoard.onMove=handle; }
        }});
        const handle=retryBoard.onMove;
        retryBoard.show(f.fen,{savedWin:f.winChanceBefore});
        retryBoard.el.scrollIntoView({block:'center'});
      };
      const extra = tested.filter((t) => ![f.best.move, f.played.move].includes(t.move));
      momentDetail($('#detail'), m, { asked: extra, pick: pick.move, plan: ctx.plan && `In this position I chose ${pick.move}. My thinking: ${ctx.plan}` });
      $('[data-next]').onclick = () => finish(failed);
    };

    if(!quick) return askThreat();
    view.innerHTML=`<div class="busy">
      <div class="heading"><span class="small soft">${lessonMode.repeat?'Extra practice':'Game practice'} · ${n} / ${total}</span><button class="link" id="leaveLesson">End</button></div>
      <h1>${color==='w'?'White':'Black'} to move</h1>
      <p class="soft">Move ${f.moveNumber} vs ${esc(opponent(lessonMode.game))} · Play your move.</p>
      <div id="board"></div><p id="quickStatus" role="status" class="small soft">${lessonMode.repeat?'Review dates will stay the same.':''}</p>
      <button class="btn" id="guide">Guide me step by step</button></div>`;
    window.scrollTo(0,0);
    const guide=$('#guide'),status=$('#quickStatus');
    $('#leaveLesson').onclick=()=>{cancelled=true;finish(null);};
    guide.onclick=()=>{quick=false;askThreat();};
    const play=async mv=>{
      board.onMove=null;
      guide.disabled=true;
      ctx.chosen=mv;
      ctx.candidates=[mv];
      status.textContent='Checking '+mv.san+'…';
      try {await judge();}
      catch(err){status.textContent=err.message;guide.disabled=false;board.onMove=play;}
    };
    const board=new Board($('#board'),{orientation:color,onMove:play});
    board.show(f.fen,{marks:last,savedWin:f.winChanceBefore});
  });
}

// Stockfish's verdict on any legal move, as a line the coach can talk about.
async function testMove(f, san) {
  const b = f.best, p = f.played;
  if (san === b.move) return { move: san, line: b.line, winChance: f.winChanceBefore, materialChange: b.materialChange, matesIn: b.mateIn };
  if (san === p.move) return { move: san, line: [san, ...p.replyLine], winChance: p.winChanceAfter, materialChange: p.materialChange, allowsMateIn: p.allowsMateIn };
  const c = new Chess(f.fen);
  const move = c.move(san);
  if (c.isCheckmate()) return { move: move.san, line: [move.san], winChance: 100, materialChange: 0, matesIn: 1 };
  if (c.isDraw()) return { move: move.san, line: [move.san], winChance: 50, materialChange: 0, draw: true };
  const [r] = await getEngine().search(c.fen(), { nodes: 300000 });
  return {
    move: move.san, line: [move.san, ...toSan(c.fen(), r.pv, 6).san], winChance: Math.round(100 - r.win),
    materialChange: swing(f.fen, [move.from + move.to + (move.promotion || ''), ...r.pv], f.you[0]),
    allowsMateIn: r.mate > 0 ? r.mate : null, matesIn: r.mate < 0 ? 1 - r.mate : null,
  };
}

// ---------- Explaining one position ----------

async function askCoach(kind, facts, question) {
  let problems = [];
  for (let attempt = 0; attempt < 2; attempt++) {
    const answer = await api('POST', 'coach', { kind, facts: facts.recentExamples ? { ...facts, recentExamples: facts.recentExamples.map(({ localId, ...rest }) => rest) } : facts, question, problems });
    problems = findProblems(answer, facts);
    if (!problems.length) return answer;
  }
  throw Object.assign(new Error('The AI kept mentioning moves Stockfish never gave, so its answer was thrown out.'), { rejected: true });
}

// What happens after one particular move, from Stockfish's numbers alone.
function moveStory(f, t, intro) {
  const loss = f.winChanceBefore - t.winChance;
  const fine = loss <= 5;
  const reply = t.line[1];
  const pts = (n) => `${plural(Math.abs(n), 'point')} of material`;
  const isBest = t.move === f.best.move;
  const what = `${intro} ${isBest ? `It's the best move here, and your win chance is ${t.winChance} out of 100.`
    : fine ? `It holds up: your win chance stays at about ${t.winChance} out of 100.`
      : `Your win chance drops from ${f.winChanceBefore} to ${t.winChance} out of 100.`}`;
  const why = [];
  const evidence=!fine && consequence(f.fen,t.line);
  if (evidence) why.push(evidence);
  else if (t.matesIn) why.push(t.matesIn === 1 ? 'It\'s checkmate.' : `It forces checkmate in ${t.matesIn}.`);
  else if (t.draw) why.push('It ends the game in a draw.');
  else if (t.allowsMateIn) why.push(`It allows checkmate in ${t.allowsMateIn}, starting with ${reply}.`);
  else if (t.materialChange > 0) why.push(`It comes out about ${pts(t.materialChange)} ahead${reply ? `, even after their best reply, ${reply}` : ''}.`);
  else if (t.materialChange < 0) why.push(`Their best reply is ${reply}, and you come out about ${pts(t.materialChange)} down.${fine ? ' That\'s about as good as it gets here.' : ''}`);
  else if (reply) why.push(fine ? `Their best reply is ${reply}, and no material is lost.` : `No material is lost right away, but their best reply, ${reply}, ${t.winChance < 45 ? 'leaves them with the better position' : t.winChance <= 55 ? 'evens things up' : 'gives back part of your advantage'}.`);
  if (f.threat && reply === f.threat.move && !fine) why.push('That\'s the threat you needed to deal with first.');
  if (!isBest && !fine) {
    const b = f.best;
    why.push(`${b.move} was better${b.mateIn ? `, with checkmate in ${b.mateIn}` : b.materialChange > 0 && b.materialChange > t.materialChange ? `, coming out about ${pts(b.materialChange)} ahead` : b.materialChange === 0 && t.materialChange < 0 ? ', because it keeps the material level' : `, keeping your estimated win chance at ${f.winChanceBefore}%`}.`);
  }
  return { what, why: why.join(' ') };
}

const coachHtml = (x) => `<h2>What happened</h2><p>${esc(x.what)}</p><h2>Why</h2><p>${esc(x.why)}</p>
  ${x.cue ? `<h2>What should have caught your eye</h2><p>${esc(x.cue)}</p>` : ''}
  ${x.steps?.length ? `<h2>How to find it at the board</h2><ol>${x.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
  ${x.plan ? `<h2>What to aim for next</h2><p>${esc(x.plan)}</p>` : ''}${x.rule ? `<p class="rule">${esc(x.rule)}</p>` : ''}`;

// Keep the board and its listeners mounted while switching between views.
function panels(host, label, groups) {
  const bar = document.createElement('div');
  bar.className = 'switcher';
  bar.setAttribute('role','group');
  bar.setAttribute('aria-label',label);
  const tabs = groups.map(([title, nodes]) => {
    const button = document.createElement('button');
    button.textContent = title;
    bar.append(button);
    const pane = document.createElement('section');
    pane.setAttribute('aria-label',title);
    pane.append(...nodes);
    host.append(pane);
    button.onclick = () => select(title);
    return {title, button, pane};
  });
  function select(name) {
    for (const {title,button,pane} of tabs) {
      const active = name === title;
      button.setAttribute('aria-pressed', active);
      pane.hidden = !active;
      const lab = pane.querySelector('.lab');
      if (lab) lab.open = active;
    }
  }
  host.prepend(bar);
  select(groups[0][0]);
  return select;
}

function momentDetail(el, m, { asked = [], pick = null, plan = '' } = {}) {
  const f = m.facts;
  const history = memory(state, m);
  const context = state.settings.useHistory ? { ...f, recentExamples: history } : f;
  const lines = [
    { name: pick === f.best.move ? `Your pick: ${pick} (best)` : `Best: ${f.best.move}`, fen: f.fen, san: f.best.line, tone: 'good', of: 'best', move: f.best.move },
    ...(f.played.move === f.best.move || (m.kind === 'control' && pick !== f.played.move) ? [] : [{ name: pick === f.played.move ? `Pick & game: ${pick}` : `In your game: ${f.played.move}`, fen: f.fen, san: [f.played.move, ...f.played.replyLine], tone: m.kind === 'control' ? 'good' : 'bad', of: 'game', move: f.played.move }]),
    ...(f.threat ? [{ name: 'Their threat', fen: passTurn(f.fen), san: f.threat.line, tone: 'bad', of: 'threat' }] : []),
    ...asked.map((a) => ({ name: a.move === pick ? `Your pick: ${a.move}` : `Other: ${a.move}`, fen: f.fen, san: a.line, tone: f.winChanceBefore - a.winChance <= 5 ? 'good' : 'bad', of: 'tried', move: a.move, test: a }))
      .sort((a, b) => b.name.startsWith('Your pick') - a.name.startsWith('Your pick')),
  ];
  el.innerHTML = `<div class="chips" role="tablist" aria-label="Lines">${lines.map((l, i) => `<button class="chip" role="tab" data-line="${i}" aria-selected="${!i}">${esc(l.name)}</button>`).join('')}</div>
    <div class="b"></div><div class="lineplay"><button class="btn" data-step="-1" aria-label="Back one move">‹</button><p class="num"></p><button class="btn" data-step="1" aria-label="Forward one move">›</button></div>
    <section class="card coach"><p class="soft">The coach is looking at this…</p></section>
    <section class="card"><h2>Ask about the starting position</h2><p class="soft small">For a follow-up move, tap it in Moves and choose Why.</p><div class="answers" aria-live="polite"></div><form><label for="q">Question</label><input id="q" type="text" maxlength="500" placeholder="Why not Nf5?" required><div class="row"><button class="btn">Ask</button></div></form></section>`;

  const board = new Board($('.b', el), { orientation: f.you[0] });
  // Open on your pick after training, or on the game move when looking back at a game.
  let cur = Math.max(0, lines.findIndex((l) => (pick ? l.move === pick : l.of === 'game')));
  const showLine = explore(el, board, getEngine, f.you[0], f);
  const paint = () => {
    showLine(lines[cur]);
    el.querySelectorAll('[data-line]').forEach((b, i) => b.setAttribute('aria-selected', i === cur));
  };
  paint();

  if (history.length) {
    const box = document.createElement('details');
    box.className = 'card';
    box.innerHTML = '<summary>Earlier games with this pattern · ' + history.length + '</summary>';
    for (const h of history) {
      const b = document.createElement('button');
      b.className = 'btn';
      b.textContent = h.date + ' · Move ' + h.moveNumber + ' · −' + h.loss + ' points';
      b.onclick = async () => {
        const old = await api('GET', 'moments/' + enc(h.localId));
        if (!box.isConnected) return;
        const back = document.createElement('button');
        back.className = 'link';
        back.textContent = '← Current position';
        const past = document.createElement('div');
        el.before(back,past);
        el.hidden = true;
        back.onclick = () => { back.remove(); past.remove(); el.hidden = false; };
        momentDetail(past, old);
      };
      box.append(b);
    }
    el.append(box);
  }
  lenses(board);
  compare(el, f, asked, testMove);
  const coachEl = $('.coach', el);
  const full = { state: 'idle', error: '' };  // the explanation of the position as a whole
  const perMove = new Map();                     // the coach's words on single moves you tried
  const story = async (l) => moveStory(f, l.test || await testMove(f, l.move), {
    best: pick === l.move ? `You picked ${l.move}.` : `${l.move} was the move to find.`,
    game: pick === l.move ? `You picked ${l.move}, the same as in your game.` : `In your game you played ${l.move}.`,
    tried: pick === l.move ? `You picked ${l.move}.` : `You considered ${l.move}.`,
  }[l.of]);

  const renderCoach = async () => {
    const l = lines[cur];
    if (l.of === 'threat') {
      const t = f.threat;
      coachEl.innerHTML = `<h2>What they want</h2><p>If you ignore it, they play ${esc(t.move)}${t.mate ? ', leading to checkmate' : t.winsMaterial > 0 ? ` and win about ${plural(t.winsMaterial, 'point')} of material` : ' and improve their position'}.</p><p class="rule">${esc(THEMES.ignored_threat.habit)}</p>`;
      return;
    }
    const facts = await story(l);
    if (lines[cur] !== l) return;
    let html = `<h2>What happened</h2><p>${esc(facts.what)}</p><h2>Why</h2><p>${esc(facts.why)}</p>`;
    if (l.of === 'tried') {
      const said = perMove.get(l.move);
      if (said) html += `<h2>The coach on ${esc(l.move)}</h2><p>${esc(said.text)}</p>`;
      if (state.ai.ready && (!said || said.failed)) html += `<button class="btn" data-explain>Ask the coach about ${esc(l.move)}</button>`;
    } else if (full.state === 'ready') {
      html = `${l.of === 'game' ? '' : html}${coachHtml(m.explanation).replace('<h2>What happened</h2>', l.of === 'game' ? '<h2>What happened</h2>' : '<h2>The coach on this position</h2>')}
        <div class="row"><button class="btn${m.rating === 1 ? ' main' : ''}" data-rate="1">Helpful</button><button class="btn${m.rating === -1 ? ' main' : ''}" data-rate="-1">Not helpful</button></div><button class="link small" data-again>Explain it again</button>`;
    } else {
      const habit = m.kind === 'control' ? '' : THEMES[f.theme].habit;
      if (habit) html += `<p class="rule">${esc(habit)}</p>`;
      html += full.state === 'loading' ? '<p class="small soft">The coach is looking at this…</p>'
        : `<p class="small soft">Engine facts only. ${esc(full.error)}</p>${state.ai.ready ? '<button class="btn" data-again>Ask AI to explain</button>' : ''}`;
    }
    coachEl.innerHTML = html;
  };

  const loadCoach = async (again = false) => {
    if(full.state==='loading') return;
    if (m.explanation && !again) { full.state = 'ready'; return renderCoach(); }
    full.state = 'loading'; renderCoach();
    try {
      m.explanation = await askCoach('explain', context);
      m.rating = null;
      await api('PUT', `moments/${enc(m.id)}/explanation`, { explanation: m.explanation });
      full.state = 'ready';
    } catch (err) { full.state = 'failed'; full.error = err.message; }
    renderCoach();
  };

  const explainMove = async (l) => {
    perMove.set(l.move, { text: 'Thinking…' }); renderCoach();
    try {
      const { answer } = await askCoach('ask', { ...context, asked }, `In training I looked at ${l.move}. What happens after it, why does it work or fail, and how could I have judged it at the board?`);
      perMove.set(l.move, { text: answer });
    } catch (err) { perMove.set(l.move, { text: err.message, failed: true }); }
    renderCoach();
  };

  const ask = async (question, label = question) => {
    const box = $('.answers', el);
    const item = document.createElement('div');
    item.innerHTML = `<p class="small soft">${esc(label)}</p><p>Thinking…</p>`;
    box.append(item);
    try {
      // If you name a legal move, let Stockfish judge it so the coach has real facts to use.
      const legal = new Chess(f.fen).moves();
      const named = [...new Set((question.match(/\b(?:O-O(?:-O)?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?)/g) || []))]
        .map((s) => legal.find((l) => l.replace(/[+#]/g, '') === s)).filter(Boolean).slice(0, 2);
      for (const san of named) if (!asked.some((a) => a.move === san)) asked.push(await testMove(f, san));
      const { answer } = await askCoach('ask', { ...context, asked }, question);
      item.lastElementChild.textContent = answer;
    } catch (err) {
      const extra = asked.at(-1);
      item.lastElementChild.textContent = `${err.message}${extra ? ` Stockfish's line for ${extra.move}: ${extra.line.join(' ')} (win chance ${extra.winChance}).` : ''}`;
    }
  };

  el.onclick = async (e) => {
    const t = e.target.closest('button')?.dataset || {};
    if (t.line) { cur = Number(t.line); paint(); renderCoach(); }

    if ('explain' in t) explainMove(lines[cur]);
    if ('again' in t) loadCoach(true);
    if (t.rate) {
      m.rating = Number(t.rate);
      coachEl.querySelectorAll('[data-rate]').forEach((b) => b.classList.toggle('main', b.dataset.rate === t.rate));
      await api('PUT', `moments/${enc(m.id)}/rating`, { rating: m.rating }).catch((err) => toast(err.message));
    }
  };
  $('form', el).onsubmit = (e) => { e.preventDefault(); const q = $('#q', el); const text = q.value.trim(); if (text) { q.value = ''; ask(text); } };
  const lab = $('.lab',el);
  const nodes = [...el.children];
  const summary = el.id === 'detail' && pick ? $('#summary') : null;
  const groups = summary ? [['Result',[summary]]] : [];
  groups.push(['Moves',nodes.slice(0,nodes.indexOf(lab))],['Compare',[lab]],['Coach',nodes.slice(nodes.indexOf(lab)+1)]);
  panels(el,'Position review',groups);
  if(m.explanation) loadCoach();
  else renderCoach();
  if(!state.ai.ready) $('form',el).parentElement.hidden=true;
  if(plan && state.ai.ready){
    const feedback=document.createElement('button');
    feedback.className='btn';
    feedback.textContent='Ask AI about my reasoning';
    feedback.onclick=()=>{feedback.remove();ask(`${plan}\nWas my reasoning sound? Say which part held up and which part didn't.`, 'Your idea');};
    $('form',el).before(feedback);
  }
}

// ---------- Insights ----------

let insightTab = 'dna';
let levelOnly = true;
function insights() {
  const analyzed = state.games.filter((g) => g.analyzed_at);
  const tabs = [['dna','Profile'],['time','Speed'],['habits', 'Habits'], ['endgames', 'Endgames'], ['openings', 'Openings']];
  const record = (r) => `<span class="small soft num">${r.win} won, ${r.draw} drawn, ${r.loss} lost</span>`;
  const range = (r) => `<div class="bar" role="img" aria-label="Score ${r.range.score}%, likely between ${r.range.low} and ${r.range.high}"><span style="left:${r.range.low}%;width:${r.range.high - r.range.low}%"></span><b style="left:${r.range.score}%"></b></div>`;
  let body;
  if (insightTab === 'dna') body = analyzed.length ? '' : '<p>Analyze a game to unlock your profile.</p>';
  else if (insightTab === 'time') body = state.games.length ? breakdown(state.games,esc) : '<p>Import games to compare time controls.</p>';
  else if (insightTab === 'openings') {
    const rows = openingTable(state.games);
    body = `<p class="soft">Your score in each opening you've played at least three times. The bar shows where your real score probably sits, so a wide bar means too few games to tell.</p>
      <ul class="list">${rows.map((r) => `<li style="padding:12px 0"><b>${esc(r.name)}</b> <span class="small soft">as ${r.color === 'w' ? 'white' : 'black'}</span><br>${record(r)}${range(r)}</li>`).join('') || '<li>Not enough games yet.</li>'}</ul>`;
  } else if (insightTab === 'endgames') {
    const rows = endgameTable(state.games, { levelOnly });
    body = `<p class="soft">Your pieces against theirs, pawns left out. Q queen, R rook, B bishop, N knight.</p>
      <div class="checks"><label><input type="checkbox" data-level ${levelOnly ? 'checked' : ''}> Only endgames that started level</label></div>
      <ul class="list">${rows.map((r) => {
        const drills = state.moments.filter((m) => m.kind === 'mistake' && m.phase === 'endgame' && m.material === r.sig).length;
        return `<li style="padding:12px 0"><b>${esc(r.sig)}</b> <span class="small soft num">score ${r.range.score}%</span><br>${record(r)}${range(r)}${r.total < 10 ? '<p class="small soft" style="margin:4px 0 0">Too few games to call it a weakness.</p>' : ''}${drills ? `<button class="link" data-material="${esc(r.sig)}">Train ${plural(drills, 'position')}</button>` : ''}</li>`;
      }).join('') || `<li>${analyzed.length ? 'No endgames match yet.' : 'Analyze some games first.'}</li>`}</ul>`;
  } else {
    const rows = habits(state.games, state.moments);
    const max = rows[0]?.cost || 1;
    body = `<p class="soft">Ranked by how much win chance each one has cost you across ${plural(analyzed.length, 'analyzed game')}.</p>
      <ul class="list">${rows.map((h) => `<li style="padding:14px 0"><b>${esc(h.name)}</b><div class="bar fill"><span style="width:${(h.cost / max) * 100}%"></span></div>
        <span class="small soft num">${plural(h.count, 'time')} in ${plural(h.games, 'game')}${h.lowTime ? `, ${h.lowTime} when low on time` : ''}</span>
        ${h.trend ? `<p class="small" style="margin:4px 0 0">Last ${h.trend.window} games: ${h.trend.recent}. The ${h.trend.window} before: ${h.trend.before}. ${h.trend.clear ? (h.trend.recent < h.trend.before ? 'That\'s a real improvement.' : 'It\'s getting worse.') : 'Too close to call a change.'}</p>` : ''}
        <button class="link" data-theme="${h.theme}">Train this</button></li>`).join('') || '<li>Analyze some games first.</li>'}</ul>`;
  }
  view.innerHTML = `<h1>Statistics</h1>${filters()}<select id="statView" aria-label="Statistic">${tabs.map(([k,n])=>`<option value="${k}" ${k===insightTab?'selected':''}>${n}</option>`).join('')}</select>${body}`;
  $('#statView').onchange=e=>{insightTab=e.target.value;insights();};
  const rows=view.querySelectorAll('.list li');
  for (const row of rows) {
    const name=row.querySelector('b');
    if(!name) continue;
    const sub=name.nextElementSibling;
    const label=name.textContent+(sub?.matches('span')?' · '+sub.textContent:'');
    if(sub?.matches('span')) sub.remove();
    name.remove();
    row.querySelector('br')?.remove();
    row.style.padding='0';
    const body=document.createElement('div');
    body.append(...row.childNodes);
    row.append(body);
    fold(body,label);
  }
  if (insightTab === 'dna') profile(view, state, showExample);
  view.onclick = (e) => {
    const d = e.target.closest('button[data-theme],[data-material],[data-level]')?.dataset;
    if (!d) return;
    if (d.theme || d.material) { focus = d.theme ? { theme: d.theme } : { material: d.material }; location.hash = '#train'; }
    else { levelOnly = e.target.checked; if (e.target.matches('input')) insights(); }
  };
}

// ---------- Games ----------

let page = 0;
function gameList() {
  const count = {};
  for (const m of state.moments) if (m.kind === 'mistake') count[m.game_id] = (count[m.game_id] || 0) + 1;
  const size=5, total=state.games.length, pages=Math.max(1,Math.ceil(total/size));
  page=Math.min(page,pages-1);
  view.innerHTML=`<div class="heading"><h1>My games</h1><button class="link" id="syncNow">${config().username?'Sync':'Import'}</button></div>
    ${filters()}
    <p class="soft small">${plural(total,'game')} · Tap a game to replay it or try a move.</p>
    ${jobCard()}
    <div class="gameCards">${state.games.slice(page*size,(page+1)*size).map(g=>`<a href="#game" data-game="${esc(g.id)}">
      <span class="tag ${esc(g.result)}">${{win:'Won',loss:'Lost',draw:'Drew'}[g.result]}</span>
      <span class="grow"><b>${esc(g.color==='w'?g.black:g.white)}</b><small>${esc(formatName(g.time_class))} · ${g.played_at?new Date(g.played_at).toLocaleDateString():'Undated'}</small>${g.opening?'<small class="ecoName">'+esc(g.opening)+'</small>':''}</span>
      <small>${g.analyzed_at?plural(count[g.id]||0,'mistake'):'Replay'}</small> ›</a>`).join('') || '<p>No games here yet. <a href="#setup">Add games</a></p>'}</div>
    ${pages>1?`<div class="pager"><button class="link" data-page="-1" ${page?'':'disabled'}>Previous</button>${page+1} / ${pages}<button class="link" data-page="1" ${page+1===pages?'disabled':''}>Next</button></div>`:''}`;
  const jobPanel=view.querySelector('section.card');
  if(jobPanel && !job.running) fold(jobPanel,'Analyze games · '+state.games.filter(g=>!g.analyzed_at).length+' pending');
  view.onclick=e=>{
    wireJob(e);
    const row=e.target.closest('[data-game]');
    if(row) openGame=row.dataset.game;
    if(e.target.id==='syncNow') {
      if(config().username) sync();
      else location.hash='#setup';
    }
    if(e.target.dataset.page) {page+=Number(e.target.dataset.page);gameList();window.scrollTo(0,0);}
  };
}

const opponent=g=>g.color==='w'?g.black:g.white;
let lessonId=null;
function openLesson(id) {
  lessonId=id;
  if(location.hash==='#lesson') render();
  else location.hash='#lesson';
}

async function lesson() {
  const id=lessonId;
  let g=all.games.find(x=>x.id===id);
  if(!g) {location.hash='#games';return;}
  const title=`<p class="small soft">${esc(formatName(g.time_class))} · vs ${esc(opponent(g))}</p>`;
  const back='<button class="link" data-return>Back to game</button>';
  openGame=id;
  view.onclick=e=>{
    if(e.target.closest('[data-return]')) location.hash='#game';
    if(e.target.closest('[data-restart]')) lesson();
  };
  view.innerHTML=`<div class="busy">${title}<h1>Preparing your session</h1><div id="lessonJob"></div>${back}</div>`;
  const host=$('#lessonJob');
  if(!g.analyzed_at || !g.moments?.length && !g.summary?.lessonChecked) {
    if(job.running) {
      host.innerHTML='<p>Another analysis is running. Try again when it finishes.</p><button class="btn" data-restart>Try again</button>';
      return;
    }
    const pending=analyzeAll(1,id);
    host.innerHTML=jobCard();
    host.onclick=wireJob;
    await pending;
    if(!host.isConnected || location.hash!=='#lesson') return;
    g=all.games.find(x=>x.id===id);
  }
  const {ids,repeat}=gameLesson(g);
  if(!ids.length) {
    const retry=!g.analyzed_at || g.summary?.error;
    host.innerHTML=retry?'<p>Analysis didn’t finish.</p><button class="btn" data-restart>Try again</button>':
      '<p>No suitable position found. Replay the game to try other moves.</p>';
    $('h1').textContent='Session unavailable';
    return;
  }
  const results=[];
  for(const mid of ids) {
    const m=await api('GET','moments/'+enc(mid));
    if(location.hash!=='#lesson'||lessonId!==id) return;
    const result=await exercise(m,results.length+1,ids.length,{game:g,repeat});
    await refresh();
    if(location.hash!=='#lesson'||lessonId!==id) {if(!result && location.hash==='#home') rerenderIfIdle();return;}
    if(!result){location.hash='#game';return;}
    results.push({m,result});
  }
  g=all.games.find(x=>x.id===id);
  const solved=results.filter(x=>x.result==='none').length;
  const focus=(results.find(x=>x.result!=='none' && x.m.kind==='mistake') || results.find(x=>x.m.kind==='mistake'))?.m;
  const example=(focus || results[0].m).facts;
  const habit=focus?THEMES[focus.theme].habit:example.best.mateIn?
    'When you see a check, count the escape squares and look for a block or capture.':
    'Before committing to your move, picture the strongest reply.';
  const history=focus && earlierPattern(all.games,g,focus.theme);
  const next=gameLesson(g);
  view.innerHTML=`<section class="busy">${title}
    <h1>${solved} of ${ids.length} solved</h1>
    <p class="small soft">${repeat?'Extra practice · Review dates unchanged.':solved===ids.length?'Saved for spaced review.':'Missed positions return tomorrow.'}</p>
    <section class="card"><div class="eyebrow">In your next game</div>
    <p><strong>${esc(habit)}</strong></p>
    ${focus?`<p class="small">On move ${focus.facts.moveNumber} you played <b>${esc(focus.facts.played.move)}</b>${focus.facts.played.replyLine[0]?', allowing '+esc(focus.facts.played.replyLine[0]):''}. Stockfish prefers <b>${esc(focus.facts.best.move)}</b>.</p>`:
       `<p class="small">On move ${example.moveNumber}, your <b>${esc(example.played.move)}</b> ${example.played.move.endsWith('#')?'was checkmate.':example.played.move===example.best.move?'matched Stockfish’s first choice.':'held the position.'}</p>`}

    ${history?.hits?`<p class="small soft">${esc(THEMES[focus.theme].name)} also came up in ${history.hits} of your ${history.total} previous analyzed games in this format.</p>`:''}</section>
    <div class="gameCards">${results.map(({m,result},i)=>`<button class="lessonRow" data-result="${i}"><span>Move ${m.facts.moveNumber} · Game ${esc(m.facts.played.move)}</span><b>${result==='none'?'Solved':'Review'} ›</b></button>`).join('')}</div>
    <section id="reviewAnswer" hidden></section>
    ${!next.repeat && next.ids.length?`<button class="btn main" data-restart>Continue · ${plural(next.ids.length,'position')}</button>`:''}
    ${back}</section>`;
  window.scrollTo(0,0);
  const detail=$('#reviewAnswer');
  for(const row of view.querySelectorAll('[data-result]')) row.onclick=()=>{
    const idx=row.dataset.result;
    const close=!detail.hidden && detail.dataset.index===idx;
    detail.replaceChildren();
    detail.hidden=close;
    if(close)return;
    detail.dataset.index=idx;
    row.after(detail);
    momentDetail(detail,results[idx].m);
    detail.scrollIntoView({block:'start'});
  };
}

async function gameReview(id,showTurns=false) {
  if (!id) { location.hash = '#games'; return; }
  view.innerHTML = '<p class="soft">Opening the game…</p>';
  let g;
  try { g = await api('GET', `games/${enc(id)}`); } catch (err) { view.innerHTML = `<p>${esc(err.message)}</p><a class="btn" href="#games">Back to games</a>`; return; }
  if (location.hash !== '#game' || openGame !== id) return;
  const c = new Chess(); c.loadPgn(g.pgn);
  const moves = c.history({ verbose: true });
  const mistakes = g.moments.filter((m) => m.kind === 'mistake');
  const trail=openingTrail(moves);
  const opening=trail.at(-1)?.name||g.opening||'';
  const training=trainerLink(opening);
  const graph = g.summary?.graph || [];
  const marks=[...(g.summary?.marks||[])];
  for(const m of g.moments)marks[m.ply]=factGrade(m.facts);
  const pts = graph.map((w, i) => `${(i / Math.max(1, graph.length - 1)) * 300},${100 - w}`).join(' ');
  view.innerHTML = `<div class="busy"><div class="gamehead"><a href="#games">‹ Games</a><h1>${esc(g.white)} v ${esc(g.black)}</h1></div>
    <p class="soft small">${training?'<a href="'+training+'">'+esc(opening)+' · Train →</a>':esc(opening)}${/^https:\/\//.test(g.url || '') ? ` <a href="${esc(g.url)}" target="_blank" rel="noopener">Open original</a>` : ''}</p>
    <div id="gameViews"><div id="replay"><div id="board"></div><div class="lineplay"><button class="btn" data-go="-1" aria-label="Back one move">‹</button><p class="num" style="text-align:center"></p><button class="btn" data-go="1" aria-label="Forward one move">›</button></div>
    </div><div id="turns">${graph.length ? `<p class="small soft" style="margin:14px 0 4px">Your win chance through the game</p><svg class="graph" viewBox="0 0 300 100" preserveAspectRatio="none" role="img" aria-label="Win chance graph"><line x1="0" x2="300" y1="50" y2="50" stroke="var(--line)" stroke-width="1" vector-effect="non-scaling-stroke"/><polyline points="${pts}" fill="none" stroke="var(--ink)" stroke-width="2" vector-effect="non-scaling-stroke"/>${mistakes.map((m) => `<line x1="${(m.ply / (graph.length - 1)) * 300}" x2="${(m.ply / (graph.length - 1)) * 300}" y1="0" y2="100" stroke="var(--flag)" stroke-width="2" vector-effect="non-scaling-stroke"/>`).join('')}</svg>` : ''}
    <button class="btn main lessonStart" id="practiceGame">${!g.analyzed_at?'Analyze & practice this game':gameLesson(g).repeat?'Replay practice · unscored':'Practice this game'}</button>
    <h2 style="margin-top:20px">${g.analyzed_at ? (mistakes.length ? 'Turning points' : 'No big mistakes in this one') : 'Not analyzed yet'}</h2>
    ${g.analyzed_at?'':'<button class="btn" id="oneGame">Analyze only</button><div id="oneStatus"></div>'}
    <ul class="list">${mistakes.map((m) => `<li><button class="item" data-moment="${esc(m.id)}">${stamp(marks[m.ply],true)}<span class="tag num">${m.facts.moveNumber}${m.facts.you === 'white' ? '.' : '…'} ${esc(m.facts.played.move)}</span><span class="grow">${esc(THEMES[m.theme].name)}</span><span class="small soft num">−${Math.round(m.win_loss)}</span></button></li>`).join('')}</ul></div></div></div>
    <section id="position" class="busy" hidden><button class="link" id="backTurns">← Turning points</button>
      <strong id="turnTitle"></strong><div id="detail"></div></section>`;
  const board = new Board($('#board'), { orientation: g.color });
  const review = explore($('#replay'), board, getEngine, g.color, null, {graph,moves,marks,trail});
  lenses(board);
  review({fen:moves[0]?.before || c.fen(),san:moves.map(m=>m.san),of:'replay'});
  const game = $('#gameViews').parentElement;
  const position = $('#position');
  const choose=panels($('#gameViews'),'Game review',[['Replay',[$('#replay')]],['Turning points',[$('#turns')]]]);
  if(g.summary?.marks?.length || trail.some(t=>t.book)){
    const counts=document.createElement('div');
    counts.className='gradeCounts';
    for(const label of ['Book','Blunder','Miss','Mistake','Good','Best','Brilliant']){
      const plies=moves.flatMap((mv,i)=>mv.color===g.color&&(label==='Book'?trail[i].book:marks[i]?.label===label)?[i+1]:[]);
      if(!plies.length)continue;
      let at=0;
      const button=document.createElement('button');
      button.innerHTML=stamp({label})+' <strong>'+plies.length+'</strong>';
      button.onclick=()=>{
        choose('Replay');
        review.seek(plies[at++%plies.length]);
        $('#replay').scrollIntoView({block:'start'});
      };
      counts.append(button);
    }
    if(counts.childElementCount){
      const title=document.createElement('p');
      title.className='small soft';
      title.textContent='Your moves · Tap to cycle. Book can overlap a rating.';
      $('#practiceGame').before(title,counts);
    }
  }
  if(resumeOpening?.id===id && resumeOpening.at<=moves.length){
    review.seek(resumeOpening.at);
    choose('Replay');
  }else if(showTurns) choose('Turning points');
  resumeOpening=null;
  $('.gamehead').parentElement.addEventListener('click',function remember(e){
    if(!e.target.closest('a[href^="#openings/"]'))return;
    const select=$('#replay select[aria-label="Jump to move"]');
    resumeOpening={id,at:select?.closest('section[hidden]')?0:Number(select?.value||0)};
  });
  $('#practiceGame').onclick=()=>openLesson(id);
  const one=$('#oneGame');
  if(one) one.onclick=async()=>{
    if(job.running) return toast('Analysis in progress. Try again when it finishes.');
    if(state.games.find(x=>x.id===id)?.analyzed_at) return gameReview(id,true);
    one.hidden=true;
    const pending=analyzeAll(1,id);
    const status=$('#oneStatus');
    status.innerHTML=jobCard();
    status.onclick=wireJob;
    await pending;
    if(!one.isConnected) return;
    status.replaceChildren();
    one.hidden=false;
    if(!state.games.find(x=>x.id===id)?.analyzed_at) return;
    if(one.closest('section').hidden) one.textContent='Show analysis';
    else gameReview(id,true);
  };
  $('#backTurns').onclick = () => {
    position.hidden = true;
    $('#detail').replaceChildren();
    game.hidden = false;
    window.scrollTo(0,0);
  };
  view.onclick = (e) => {
    const b = e.target.closest('[data-moment]');
    if (!b) return;
    const m = g.moments.find((x) => x.id === b.dataset.moment);
    game.hidden = true;
    position.hidden = false;
    $('#turnTitle').textContent = 'Move '+m.facts.moveNumber+' · '+m.facts.played.move;
    momentDetail($('#detail'), m);
    window.scrollTo(0,0);
  };
}

// ---------- Setup ----------

const pasted = { text: '' };
function setup() {
  const c = config();
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  view.innerHTML = `<h1>Settings</h1>
    <section class="card"><h2>Chess Coach v${esc(VERSION)}</h2>
      <p class="soft" role="status" id="releaseStatus">Checks for updates when you open or return to the app.</p>
      <button class="btn" id="checkRelease">Check for updates</button>
      <button class="btn main" id="installRelease" hidden>Update now</button>
    </section><label>Appearance <select id="appearance"><option value="auto">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label>
    ${standalone || !/iPhone|iPad|Android/.test(navigator.userAgent) ? '' : '<section class="card"><h2>Add it to your Home Screen first</h2><p class="small soft">Use your browser\'s Share or menu button, choose Add to Home Screen, then open it from there. Your progress is saved in that copy, and iPhones can clear data from sites you haven\'t opened for a week.</p></section>'}
    <section class="card"><h2>Your Chess.com games</h2><p class="small soft">No login needed. Checks for new games when you open or return.</p>
      <form id="cc"><label for="user">Username</label><input id="user" type="text" autocapitalize="none" autocorrect="off" autocomplete="off" spellcheck="false" value="${esc(c.username)}" required>
      <p class="small soft">Automatically imports the latest 50 games each for bullet, blitz and rapid. Your saved games stay here.</p>
      <button class="btn main">Get my games</button></form>
      <details><summary>Add a PGN file instead</summary>
      <label for="names">Names you play under <span class="soft small">(comma separated)</span></label><input id="names" type="text" autocapitalize="none" value="${esc(c.aliases.join(', '))}">
      <label class="btn file" for="file" style="margin-top:12px">Choose PGN files</label><input id="file" class="sr" type="file" multiple>
      <label for="paste">Or paste games here</label><textarea id="paste" placeholder="[Event &quot;Live Chess&quot;]…">${esc(pasted.text)}</textarea><div class="row"><button class="btn" data-paste>Add pasted games</button></div></details></section>
    <section class="card"><h2>AI coach</h2><label><input type="checkbox" id="history" ${c.useHistory ? 'checked' : ''}> Include past patterns in AI answers</label><p class="small soft">Shares up to three earlier examples with OpenAI by date, theme, move number and evaluation loss. Applies to new answers.</p><p class="small soft">${state.ai.ready ? `On, using ${AI_MODEL}. ${c.aiDay === new Date().toDateString() ? c.aiCalls : 0} of 60 calls used today.` : 'Optional. Without it you still get the training and Stockfish\'s facts. It needs an OpenAI API key, which is billed separately from ChatGPT Plus.'}</p>
      ${state.ai.ready ? '<button class="btn" data-nokey>Remove the key</button>' : '<form id="ai"><label for="key">OpenAI API key</label><input id="key" type="password" autocomplete="off" required><p class="small soft" style="margin-top:8px">Saved only in this browser. Use a separate key with a low spending limit.</p><button class="btn">Turn on</button></form>'}</section>
    <section class="card"><h2>Backup</h2><p class="small soft">Your games and progress live only on this device. A backup moves them to another one. It doesn't include your AI key.</p>
      <div class="row"><button class="btn" data-backup>Save backup</button><label class="btn file" for="restore" style="margin:0">Restore</label><input id="restore" class="sr" type="file"></div></section>
    <p class="small soft">Built with <a href="https://github.com/nmrugg/stockfish.js" target="_blank" rel="noopener">Stockfish</a> (GPL-3.0), chess.js, and pieces by Cburnett (CC BY-SA 3.0).</p>`;

  $('#checkRelease').onclick = () => checkRelease(true);
  $('#installRelease').onclick = () => {
    if (!newRelease) return;
    if (job.running || syncing) return toast('Finish syncing or analyzing games first.');
    const url = new URL(location.href);
    url.searchParams.set('v',newRelease);
    url.searchParams.set('refresh',String(Date.now()));
    location.replace(url.href);
  };
  $('#appearance').value = c.theme || 'dark';
  $('#appearance').onchange = async e => {
    const theme = e.target.value;
    document.documentElement.dataset.theme = theme;
    await api('PUT','settings',{theme});
    await refresh();
  };
  for (const card of [...view.querySelectorAll(':scope > section.card')]) {
    const title=card.querySelector('h2');
    if(!title || card.querySelector('#checkRelease')) continue;
    fold(card,title.textContent,!!card.querySelector('#cc') && !c.username);
    title.remove();
  }
  paintRelease();
  const saveNames = () => {
    const next = { username: $('#user').value.trim(), aliases: $('#names').value.split(',').map((s) => s.trim()).filter(Boolean) };
    return api('PUT', 'settings', next).then(() => { state.settings = { ...state.settings, ...next }; return next; });
  };
  $('#cc').onsubmit = async (e) => {
    e.preventDefault();
    if (syncing) return toast('Sync in progress.');
    filter='all'; applyFilter();
    const btn = $('button', e.target);
    btn.disabled = true; btn.textContent = 'Loading your games…';

    try { await saveNames(); await sync(); } catch (err) { toast(err.message); }
    btn.disabled = false; btn.textContent = 'Get my games';
    if (!syncError && location.hash === '#setup') location.hash = '#home';
  };
  $('#history').onchange = async e => { await api('PUT', 'settings', { useHistory: e.target.checked }); await refresh(); };
  if ($('#ai')) $('#ai').onsubmit = async (e) => { e.preventDefault(); if (!aiKey.set($('#key').value.trim())) return toast('This browser won\'t save the key.'); await refresh(); setup(); toast('AI coach is on'); };
  if ($('[data-nokey]')) $('[data-nokey]').onclick = async () => { aiKey.set(''); await refresh(); setup(); };
  $('[data-backup]').onclick = async () => {
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([await backup()], { type: 'application/json' }));
      a.download = `chess-coach-backup-${new Date().toLocaleDateString('en-CA')}.json`;
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    } catch (err) { toast(err.message); }
  };
  $('#restore').onchange = async (e) => {
    const [file] = e.target.files;
    e.target.value = '';
    if (!file || (all.games.length && !confirm('Replace everything on this device with the backup?'))) return;
    try { await restore(await file.text()); location.hash = '#train'; location.reload(); } catch (err) { toast(err.message); }
  };
  $('#paste').oninput = (e) => { pasted.text = e.target.value; };
  view.onchange = (e) => { if (e.target.matches('#names')) saveNames().catch((err) => toast(err.message)); };

  const add = async (texts) => {
    const c2 = await saveNames();
    const known = new Set(all.games.map((g) => g.id));
    let added = 0, total = 0, unknown = 0, repeats = 0, detected = null;
    toast('Reading your games…');
    for (const text of texts) {
      const r = await fromPgn(text, [c2.username, ...c2.aliases]);
      if (r.games.length && r.detected && ![c2.username, ...c2.aliases].some(n => n.toLowerCase() === r.detected.toLowerCase()) &&
          !confirm('Import these games as ' + r.detected + ' and remember this alias?')) continue;
      const wanted = r.games;
      total += r.total; unknown += r.skipped; detected ||= r.detected;
      const fresh = wanted.filter((g) => !known.has(g.id));
      repeats += wanted.length - fresh.length;
      fresh.forEach((g) => known.add(g.id));
      added += await save(fresh);
    }
    if (detected && ![c2.username, ...c2.aliases].some((n) => n.toLowerCase() === detected.toLowerCase())) {
      const aliases = [...c2.aliases, detected];
      await api('PUT', 'settings', { aliases }); state.settings = { ...state.settings, aliases };
    }
    if (!total) return toast('No games found in that. It should be a PGN file.');
    if (unknown === total) return toast('Couldn\'t tell which player is you. Check the username, then try again.');
    toast([`Added ${plural(added, 'game')}`, repeats && `${repeats} already here`, unknown && `${unknown} skipped`].filter(Boolean).join(', '));
    if (added) { filter='all'; applyFilter(); pasted.text = ''; location.hash = '#games'; }
  };
  $('#file').onchange = async (e) => {
    const files = [...e.target.files];
    try { await add(await Promise.all(files.map((f) => f.text()))); } catch (err) { toast(err.message); }
    e.target.value = '';
  };
  $('[data-paste]').onclick = () => add([$('#paste').value]).catch((err) => toast(err.message));
}

let newRelease = null;
let releasePending = false;
let releaseMessage = '';
let lastCheck = 0;
function paintRelease() {
  $('#updateBadge').hidden = !newRelease;
  if (!$('#releaseStatus')) return;
  const release=$('#releaseStatus').closest('details');
  if(newRelease && release) release.open=true;
  $('#checkRelease').disabled = releasePending;
  $('#installRelease').hidden = !newRelease || releasePending;
  $('#releaseStatus').textContent = releasePending ? 'Checking…' : newRelease
    ? 'Version '+newRelease+' is available. Updating reloads this page. Save any edits first.'
    : releaseMessage || 'Checks for updates on launch and resume.';
}

// Inspect the published entry point without executing it or touching site storage.
async function checkRelease(manual = false) {
  if (releasePending || (!manual && Date.now()-lastCheck < 15000)) return;
  releasePending = true;
  lastCheck = Date.now();
  paintRelease();
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(),10000);
  try {
    const url = new URL('./', location.href);
    url.searchParams.set('check',String(lastCheck));
    const response = await fetch(url,{cache:'no-store', signal:controller.signal});
    if (!response.ok) throw Error();
    const version = (await response.text()).match(/<script\b[^>]*\bsrc=["'](?:\.\/)?app\.js\?v=(\d+)["']/i)?.[1];
    if (!version || Number(version)<Number(VERSION)) throw Error();
    newRelease = Number(version)>Number(VERSION) ? version : null;
    releaseMessage = 'Up to date. Checks automatically on launch and resume.';
  } catch {
    newRelease = null;
    releaseMessage = 'Could not verify the latest version. Check your connection and try again.';
  } finally {
    clearTimeout(timer);
    releasePending = false;
    paintRelease();
  }
}
document.addEventListener('visibilitychange',()=>{ if (!document.hidden) checkRelease(); });
window.addEventListener('pageshow',()=>checkRelease());
window.addEventListener('online',()=>checkRelease(true));
start();


function home() {
  filter='all'; focus=null; page=0; applyFilter();
  const {username,aliases,profile}=config();
  const user=username.trim(), name=user||aliases[0]||'Welcome';
  const info=user && profile?.user===user.toLowerCase()?profile:null;
  const {streak,thisWeek}=activity(all.attempts);
  const due=all.moments.filter(m=>m.due_at<=Date.now()).length;
  const topic=priorities(all)[0];
  const latest=all.games[0];
  const ratings=formats.map(t=>{
    const delta=weeklyDelta(info,t);
    return `<a href="#games" data-speed="${t}"><small>${formatName(t)}</small><strong>${info?.ratings[t]??'—'}</strong>
      ${delta==null?'':`<small class="${delta>0?'gain':delta<0?'drop':''}">${delta>0?'+':''}${delta}</small>`}</a>`;
  }).join('');
  view.innerHTML=`<section class="hero profile">
    <a href="#setup"><span class="avatar">${esc(name==='Welcome'?'♟':name.slice(0,2))}</span> ${user?'Chess.com':'My profile'}</a>
    <h1>${esc(name)}</h1>
    ${user||all.games.length?`<div>${streak}-day streak · ${thisWeek.filter(a=>a.failed_step==='none').length} solved this week</div>`:
      '<p>Turn every game you play into a personalized training session.</p>'}</section>
    ${user?`<div class="heading"><h2>Ratings <small>· 7-day change</small></h2><button class="link" id="syncNow">Sync ↻</button></div>
      <div class="tiles ratings">${ratings}</div>
      <small class="stamp">${esc(syncError || (info?.updated?'Updated '+new Date(info.updated).toLocaleString(undefined,{dateStyle:'short',timeStyle:'short'}):'Ratings unavailable'))}</small>`:
      '<a class="btn main connect" href="#setup">Connect Chess.com or import a PGN</a>'}
    ${job.running?jobCard():latest?`<button class="latest" id="latest"><span><small>Latest game · ${esc(formatName(latest.time_class))} vs ${esc(opponent(latest))}</small>
      ${!latest.analyzed_at?'Analyze & practice':gameLesson(latest).repeat?'Replay practice · unscored':'Practice this game'}</span><b>→</b></button>`:''}
    ${all.games.length?`<div class="tiles actions"><a href="#games"><span>♜</span>My games<small>${all.games.length} saved</small></a>
      <a href="#train"><span>♞</span>Practice puzzles<small>${due?due+' ready':'Choose a session'}</small></a></div>
    <details class="fold"><summary>What to work on</summary>
      ${topic?`<h2>${esc(topic.name)}</h2><p>${esc(topic.habit)}</p><a href="#coach">Open coaching plan →</a>`:
        '<p>Analyze games to find patterns in your mistakes.</p><a href="#games">Find practice positions →</a>'}</details>
    <details class="fold"><summary>My progress</summary>${report(all)}<a href="#insights">All statistics →</a></details>`:
    '<p class="soft">Play on Chess.com, then return here to replay a game, try another move or practice a mistake.</p>'}`;
  view.onclick=e=>{
    wireJob(e);
    if(e.target.closest('#latest')) openLesson(latest.id);
    if(e.target.id==='syncNow') sync();
    const t=e.target.closest('[data-speed]')?.dataset.speed;
    if(t) {filter=t;page=0;focus=null;applyFilter();}
    if(e.target.dataset.day) {
      const d=new Date(+e.target.dataset.day);
      const matches=state.attempts.filter(a=>new Date(a.at).toDateString()===d.toDateString());
      $('#dayNote').textContent=d.toLocaleDateString()+' · '+matches.filter(a=>a.failed_step==='none').length+' solved in '+plural(matches.length,'attempt');
    }
  };
}

function coach() {
  const list=priorities(state);
  const available = new Set(state.moments.filter(m=>m.due_at<=Date.now()).map(m=>m.theme));
  view.innerHTML=`<h1>Coaching plan</h1>${filters()}<p class="small soft">Based on recent games, practice misses and due reviews.</p>
    ${list.map((h,i)=>`<details class="fold"><summary>${i+1}. ${esc(h.name)} · ${plural(h.games,'game')}</summary><p>${esc(h.habit)}</p><p class="small soft">${esc(h.reason)}</p>
    <div class="row"><button class="btn main" data-drill="${i}" ${available.has(h.theme)?'':'disabled'}>${available.has(h.theme)?'Train':'Not due'}</button><button class="btn" data-example="${i}">See example</button></div>
    ${transfer(state,h.theme)}</details>`).join('') || '<p>Analyze games to find your first pattern.</p><a class="btn" href="#games">Review games</a>'}`;
  view.onclick=e=>{
    const d=e.target.dataset;
    if(d.drill!==undefined) {focus={theme:list[d.drill].theme};location.hash='#train';}
    if(d.example!==undefined) showExample(list[d.example].ids[0]);
  };
}

async function showExample(id) {
  const hash=location.hash;
  try {
    const m=await api('GET','moments/'+enc(id));
    if(location.hash!==hash) return;
    view.innerHTML='<button class="link" id="return">← Back</button><h1>'+esc(THEMES[m.theme].name)+'</h1><div class="busy" id="detail"></div>';
    view.onclick=null;
    $('#return').onclick=render;
    momentDetail($('#detail'),m);
    window.scrollTo(0,0);
  } catch(err) {toast(err.message);}
}
