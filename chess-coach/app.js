import { report, transfer, breakdown } from './journey.js?v=8';
import { compare, lenses, profile, week, memory } from './studio.js?v=8';
import { Chess } from './lib/chess.js';
import { Engine } from './engine.js';
import { Board } from './board.js';
import { analyzeGame, passTurn, swing, toSan, THEMES } from './analyze.js';
import { fromChessCom, fromPgn } from './importer.js';
import { open, api, backup, restore, aiKey, AI_MODEL } from './backend.js';
import { habits, endgameTable, openingTable, session, library } from './insights.js';
import { findProblems } from './verify.js';

const $ = (sel, root = document) => root.querySelector(sel);
const view = $('#view');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
// The version comes from the ?v= number in index.html, so there's only one place to change it.
const VERSION = new URL(import.meta.url).searchParams.get('v') || 'dev';
let state = null;
let engine = null;
let focus = null;
const getEngine = () => (engine ||= new Engine());
const toast = (msg) => { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 4500); };

const enc = encodeURIComponent;
const config = () => ({ username: '', aliases: [], timeClasses: ['blitz', 'rapid', 'classical', 'daily'], gameLimit: 200, ...state.settings });
async function refresh() { state = await api('GET', 'state'); }

// ---------- Start-up and navigation ----------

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
  if (!screens[location.hash.slice(1)]) history.replaceState(null, '', state.games.length ? '#home' : '#setup');
  render();
  checkRelease();
  if (config().username) sync({ quiet: true });
}

let openGame = null;
const screens = { home, coach, train: trainHome, insights, games: gameList, game: gameReview, setup };
function render() {
  if (!state) return;
  const name = location.hash.slice(1);
  document.documentElement.dataset.theme = state.settings.theme || 'auto';
  const screen = screens[name] || home;
  for (const a of document.querySelectorAll('#tabs a, .mast a')) {
    const on = a.hash === `#${name === 'game' ? 'games' : name}`;
    on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  }
  view.onclick = view.onchange = null;
  screen(openGame);
}
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); view.focus({ preventScroll: true }); });

// ---------- Importing ----------

let syncing = false;
async function sync({ quiet = false } = {}) {
  if (syncing) return;
  syncing = true;
  const c = config();
  try {
    const { found, missed } = await fromChessCom(c.username, { limit: c.gameLimit, timeClasses: c.timeClasses, known: new Set(state.games.map((g) => g.id)), full: !quiet || !!c.syncGap }, (n) => { if (!quiet) toast(`Found ${plural(n, 'new game')} so far`); });
    const added = await save(found);
    // Look again at every month next time if one didn't load.
    if (!!c.syncGap !== !!missed) { await api('PUT', 'settings', { syncGap: !!missed }); await refresh(); }
    if (missed && !quiet) toast(`Added ${plural(added, 'game')}. ${plural(missed, 'month')} didn't load, and the app will try again next time.`);
    else if (added || !quiet) toast(added ? `Added ${plural(added, 'game')} from Chess.com` : 'You\'re up to date');
    if (added) rerenderIfIdle();
  } catch (err) { if (!quiet) toast(err instanceof TypeError ? 'Couldn\'t reach Chess.com. Check your connection.' : err.message); }
  finally { syncing = false; }
}

async function save(games) {
  let added = 0;
  for (let i = 0; i < games.length; i += 25) added += (await api('POST', 'games', { games: games.slice(i, i + 25) })).added;
  if (added) await refresh();
  return added;
}

// Don't redraw under someone who is mid-exercise or typing.
const rerenderIfIdle = () => { if (!view.querySelector('.busy') && !/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) render(); };

// ---------- Analysis queue ----------

const job = { running: false, stop: false, done: 0, total: 0, part: 0 };
async function analyzeAll(count) {
  if (job.running) return;
  const queue = state.games.filter((g) => !g.analyzed_at).slice(0, count);
  Object.assign(job, { running: true, stop: false, done: 0, total: queue.length, part: 0 });
  let lock = null;
  try { lock = await navigator.wakeLock?.request('screen'); } catch { /* not supported */ }
  try {
    rerenderIfIdle();
    await getEngine().ready;
    for (const g of queue) {
      if (job.stop) break;
      const game = await api('GET', `games/${enc(g.id)}`);
      let result;
      try { result = await analyzeGame(getEngine(), game, (p) => { job.part = p; paintJob(); }); }
      catch (err) { console.warn('Skipped a game', g.id, err); result = { summary: { error: true, endgames: [], graph: [] }, moments: [] }; }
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
  if (act?.act === 'analyze') analyzeAll(Number(act.n));
  if (act?.act === 'stop') { job.stop = true; e.target.disabled = true; toast('Stopping after this game'); }
}

// ---------- Train ----------

const TIP = {
  threat: 'after each opponent move, name their threat before you look for your own ideas.',
  search: 'before you settle on a move, run through every check and capture you have.',
  choice: 'once you like a move, picture their best reply before you play it.',
};
const STEP = { threat: 'Spotting the threat', search: 'Finding the candidate move', choice: 'Choosing between candidates' };

function sessionSize() {
  const {lengthMode = '6', customLength = 10} = state.settings;
  return lengthMode === 'all' ? Infinity : lengthMode === 'custom' ? customLength : Number(lengthMode);
}

function trainHome() {
  const list = habits(state.games, state.moments);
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

  view.innerHTML = !state.games.length
    ? `<h1>Bring in your games</h1><p class="soft">Enter your Chess.com username and the coach takes it from there.</p><a class="btn main" href="#setup">Add games</a>`
    : `<h1>Training library</h1>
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
      ${top ? `<p>${esc(top.habit)}</p>` : ''}
      ${focus ? '<button class="link" data-act="unfocus">Reset focus</button>' : ''}</section>` : ''}
    ${jobCard()}
    <div id="weekly"></div>
    ${state.attempts.length >= 6 ? `<section class="card"><h2>Where your thinking slips</h2><p>${worst ? `Most often at <b>${STEP[worst[0]].toLowerCase()}</b> · ${worst[1]} of your last ${Math.min(60, state.attempts.length)} positions.` : 'No misses lately.'} You solved ${solved}.</p></section>` : ''}`;
  if ($('#length')) {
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
function exercise(m, n, total) {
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
      board.show(f.fen, { marks: last });
      $('.chips').onclick = (e) => { const s = e.target.closest('[data-drop]')?.dataset.drop; if (s) { ctx.candidates = ctx.candidates.filter((c) => c.san !== s); paint(); } };
      $('[data-next]').onclick = askChoice;
      paint();
    };

    const askChoice = () => {
      let chosen = ctx.candidates.length === 1 ? ctx.candidates[0] : null;
      frame(3, 'Which one, and why?', 'For each move, picture their best reply. Then commit.',
        `<div class="chips">${ctx.candidates.map((c) => `<button class="chip" data-san="${esc(c.san)}" aria-pressed="${c === chosen}">${esc(c.san)}</button>`).join('')}</div>
        <label for="plan">Your idea <span class="soft small">(optional, the coach replies to it)</span></label><textarea id="plan" maxlength="500" placeholder="I want to…"></textarea>
        <div class="row"><button class="btn" data-back>Back</button><button class="btn main" data-commit ${chosen ? '' : 'disabled'}>Commit</button></div>`);
      const board = new Board($('#board'), { orientation: color });
      const paint = () => board.show(f.fen, { marks: last, arrows: chosen ? [{ uci: chosen.from + chosen.to, tone: 'good' }] : [] });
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
      const failed = good(pick) ? 'none' : f.threat && !ctx.threatOk ? 'threat' : tested.some(good) ? 'choice' : 'search';
      if (cancelled) return;
      const saved = await api('POST', 'attempts', { moment_id: m.id, failed_step: failed, move: ctx.chosen.san, plan: ctx.plan });
      if (!cancelled) reveal(failed, pick, tested, good, saved);
    };

    const reveal = (failed, pick, tested, good, saved) => {
      const ok = failed === 'none';
      const threatNote = f.threat
        ? `The threat was <b>${esc(f.threat.move)}</b>${f.threat.mate ? ', leading to mate' : f.threat.winsMaterial ? ', winning material' : ', a possible positional threat'}. ${ctx.threatOk ? 'You saw it.' : 'You missed it.'}`
        : ctx.threatGuess ? `You worried about ${esc(ctx.threatGuess.san)}, but there was no serious threat here.` : 'You were right that nothing serious was coming.';
      const why = {
        none: `${esc(pick.move)} is ${pick.move === f.best.move ? 'the best move' : `good enough. Stockfish slightly prefers ${esc(f.best.move)}`}.`,
        threat: `${esc(pick.move)} doesn't deal with what they were about to do.`,
        choice: `You had a good move on your list (${esc(tested.filter(good).map((t) => t.move).join(', '))}) and passed it over for ${esc(pick.move)}.`,
        search: `${esc(f.best.move)} never made your list, so you couldn't have chosen it.`,
      }[failed];
      view.innerHTML = `<div class="busy"><div id="summary"><div class="verdict ${ok ? 'ok' : ''}"><h2>${ok ? 'You found it' : `${{search:'Look for another candidate',threat:'Check their threat',choice:'Compare your candidates'}[failed]}`}</h2><p>${why}</p>${passed ? `<p class="small">${threatNote}</p>` : ''}</div>
        ${m.kind === 'control' ? `<p class="small soft">There was no trick in this one. In your game you played ${esc(f.played.move)}, and it was fine.</p>` : `<p class="small soft">In your game you played ${esc(f.played.move)}.</p>`}
        <section class="card recap"><h2>Your move · ${esc(pick.move)}</h2>
        <details><summary>Why this move ${ok?'works':'falls short'}</summary><p>${esc(moveStory(f,pick,'').why || 'Your move holds the position.')}</p></details>
        <p><strong>Best line</strong> ${esc(f.best.line.slice(0,4).join(' '))}</p>
        <p class="rule">${esc(THEMES[m.theme].habit || 'Check their strongest reply before you commit.')}</p>
        <button class="btn" id="retry">Retry · score unchanged</button><div id="retryBoard"></div><p role="status" id="feedback"></p></section>
        </div><div id="detail"></div><button class="btn main" data-next>${n < total ? 'Next position' : 'Finish'}</button><p class="small soft" style="margin-top:10px">Back in ${plural(saved.days, 'day')}.</p></div>`;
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
        retryBoard.show(f.fen);
        retryBoard.el.scrollIntoView({block:'center'});
      };
      const extra = tested.filter((t) => ![f.best.move, f.played.move].includes(t.move));
      momentDetail($('#detail'), m, { asked: extra, pick: pick.move, plan: ctx.plan && `In this position I chose ${pick.move}. My thinking: ${ctx.plan}` });
      $('[data-next]').onclick = () => finish(failed);
    };

    askThreat();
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
  if (t.matesIn) why.push(t.matesIn === 1 ? 'It\'s checkmate.' : `It forces checkmate in ${t.matesIn}.`);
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
    ...(f.played.move === f.best.move || (m.kind === 'control' && pick !== f.played.move) ? [] : [{ name: pick === f.played.move ? `Your pick: ${pick} (same as your game)` : `In your game: ${f.played.move}`, fen: f.fen, san: [f.played.move, ...f.played.replyLine], tone: m.kind === 'control' ? 'good' : 'bad', of: 'game', move: f.played.move }]),
    ...(f.threat ? [{ name: 'Their threat', fen: passTurn(f.fen), san: f.threat.line, tone: 'bad', of: 'threat' }] : []),
    ...asked.map((a) => ({ name: a.move === pick ? `Your pick: ${a.move}` : `Also considered: ${a.move}`, fen: f.fen, san: a.line, tone: f.winChanceBefore - a.winChance <= 5 ? 'good' : 'bad', of: 'tried', move: a.move, test: a }))
      .sort((a, b) => b.name.startsWith('Your pick') - a.name.startsWith('Your pick')),
  ];
  el.innerHTML = `<div class="chips" role="tablist" aria-label="Lines">${lines.map((l, i) => `<button class="chip" role="tab" data-line="${i}" aria-selected="${!i}">${esc(l.name)}</button>`).join('')}</div>
    <div class="b"></div><div class="lineplay"><button class="btn" data-step="-1" aria-label="Back one move">‹</button><p class="num"></p><button class="btn" data-step="1" aria-label="Forward one move">›</button></div>
    <section class="card coach"><p class="soft">The coach is looking at this…</p></section>
    <section class="card"><h2>Ask about this position</h2><div class="answers" aria-live="polite"></div><form><label for="q">Question</label><input id="q" type="text" maxlength="500" placeholder="Why not Nf5?" required><div class="row"><button class="btn">Ask</button></div></form></section>`;

  const board = new Board($('.b', el), { orientation: f.you[0] });
  // Open on your pick after training, or on the game move when looking back at a game.
  let cur = Math.max(0, lines.findIndex((l) => (pick ? l.move === pick : l.of === 'game')));
  let ply = 0;
  const paint = () => {
    const l = lines[cur];
    const c = new Chess(l.fen);
    let mv = null;
    for (const s of l.san.slice(0, ply)) mv = c.move(s);
    const first = ply === 0 && l.san[0] ? new Chess(l.fen).move(l.san[0]) : null;
    board.show(c.fen(), { marks: mv ? { [mv.from]: 'last', [mv.to]: 'last' } : {}, arrows: first ? [{ uci: first.from + first.to, tone: l.tone }] : [] });
    $('.lineplay p', el).innerHTML = l.san.map((s, i) => (i === ply - 1 ? `<b>${esc(s)}</b>` : esc(s))).join(' ');
    $('[data-step="-1"]', el).disabled = ply === 0;
    $('[data-step="1"]', el).disabled = ply >= l.san.length;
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
  const full = { state: 'loading', error: '' };  // the explanation of the position as a whole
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
        : `<p class="small soft">Engine facts only. ${esc(full.error)}</p>${state.ai.ready ? '<button class="btn" data-again>Try the coach again</button>' : ''}`;
    }
    coachEl.innerHTML = html;
  };

  const loadCoach = async (again = false) => {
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
    if (t.line) { cur = Number(t.line); ply = 0; paint(); renderCoach(); }
    if (t.step) { ply += Number(t.step); paint(); }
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
  loadCoach();
  if (plan && state.ai.ready) ask(`${plan}\nWas my reasoning sound? Say which part held up and which part didn't.`, 'Your idea');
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
  view.innerHTML = `<h1>Insights</h1><div class="chips" role="tablist">${tabs.map(([k, n]) => `<button class="chip" role="tab" data-tab="${k}" aria-selected="${insightTab === k}">${n}</button>`).join('')}</div>${body}`;
  if (insightTab === 'dna') profile(view, state, showExample);
  view.onclick = (e) => {
    const d = e.target.closest('[data-tab],button[data-theme],[data-material],[data-level]')?.dataset;
    if (!d) return;
    if (d.tab) { insightTab = d.tab; insights(); }
    else if (d.theme || d.material) { focus = d.theme ? { theme: d.theme } : { material: d.material }; location.hash = '#train'; }
    else { levelOnly = e.target.checked; if (e.target.matches('input')) insights(); }
  };
}

// ---------- Games ----------

let shown = 40;
function gameList() {
  const count = {};
  for (const m of state.moments) if (m.kind === 'mistake') count[m.game_id] = (count[m.game_id] || 0) + 1;
  view.innerHTML = `<h1>Review games</h1><p class="soft">${plural(state.games.length, 'game')}, ${state.games.filter((g) => g.analyzed_at).length} analyzed.</p>${jobCard()}
    <ul class="list">${state.games.slice(0, shown).map((g) => `<li><a class="item" href="#game" data-game="${esc(g.id)}"><span class="tag ${g.result}">${{ win: 'Won', loss: 'Lost', draw: 'Drew' }[g.result]}</span>
      <span class="grow"><b>${esc(g.color === 'w' ? g.black : g.white)}</b> <span class="small soft num">${(g.color === 'w' ? g.black_elo : g.white_elo) || ''}</span><br><span class="small soft">${g.played_at ? new Date(g.played_at).toLocaleDateString() : 'No date'}${g.time_class ? `, ${esc(g.time_class)}` : ''}</span></span>
      <span class="small soft num">${g.analyzed_at ? plural(count[g.id] || 0, 'mistake') : 'Not analyzed'}</span></a></li>`).join('')}</ul>
    ${state.games.length > shown ? '<button class="btn" data-more>Show more</button>' : ''}`;
  view.onclick = (e) => { wireJob(e); const row = e.target.closest('[data-game]'); if (row) openGame = row.dataset.game; if (e.target.matches('[data-more]')) { shown += 40; gameList(); } };
}

async function gameReview(id) {
  if (!id) { location.hash = '#games'; return; }
  view.innerHTML = '<p class="soft">Opening the game…</p>';
  let g;
  try { g = await api('GET', `games/${enc(id)}`); } catch (err) { view.innerHTML = `<p>${esc(err.message)}</p><a class="btn" href="#games">Back to games</a>`; return; }
  if (location.hash !== '#game' || openGame !== id) return;
  const c = new Chess(); c.loadPgn(g.pgn);
  const moves = c.history({ verbose: true });
  const mistakes = g.moments.filter((m) => m.kind === 'mistake');
  const graph = g.summary?.graph || [];
  const pts = graph.map((w, i) => `${(i / Math.max(1, graph.length - 1)) * 300},${100 - w}`).join(' ');
  view.innerHTML = `<div class="busy"><a class="link" href="#games">All games</a><h1>${esc(g.white)} v ${esc(g.black)}</h1>
    <p class="soft">${esc(g.opening || '')}${/^https:\/\//.test(g.url || '') ? ` <a href="${esc(g.url)}" target="_blank" rel="noopener">Open original</a>` : ''}</p>
    <div id="gameViews"><div id="replay"><div id="board"></div><div class="lineplay"><button class="btn" data-go="-1" aria-label="Back one move">‹</button><p class="num" style="text-align:center"></p><button class="btn" data-go="1" aria-label="Forward one move">›</button></div>
    </div><div id="turns">${graph.length ? `<p class="small soft" style="margin:14px 0 4px">Your win chance through the game</p><svg class="graph" viewBox="0 0 300 100" preserveAspectRatio="none" role="img" aria-label="Win chance graph"><line x1="0" x2="300" y1="50" y2="50" stroke="var(--line)" stroke-width="1" vector-effect="non-scaling-stroke"/><polyline points="${pts}" fill="none" stroke="var(--ink)" stroke-width="2" vector-effect="non-scaling-stroke"/>${mistakes.map((m) => `<line x1="${(m.ply / (graph.length - 1)) * 300}" x2="${(m.ply / (graph.length - 1)) * 300}" y1="0" y2="100" stroke="var(--flag)" stroke-width="2" vector-effect="non-scaling-stroke"/>`).join('')}</svg>` : ''}
    <h2 style="margin-top:20px">${g.analyzed_at ? (mistakes.length ? 'Turning points' : 'No big mistakes in this one') : 'Not analyzed yet'}</h2>
    <ul class="list">${mistakes.map((m) => `<li><button class="item" data-moment="${esc(m.id)}"><span class="tag num">${m.facts.moveNumber}${m.facts.you === 'white' ? '.' : '…'} ${esc(m.facts.played.move)}</span><span class="grow">${esc(THEMES[m.theme].name)}</span><span class="small soft num">−${Math.round(m.win_loss)}</span></button></li>`).join('')}</ul></div></div></div>
    <section id="position" class="busy" hidden><button class="link" id="backTurns">← Turning points</button>
      <strong id="turnTitle"></strong><div id="detail"></div></section>`;
  const board = new Board($('#board'), { orientation: g.color });
  let at = 0;
  const go = (n) => {
    at = Math.max(0, Math.min(moves.length, n));
    const m = moves[at - 1];
    board.show(m ? m.after : moves[0]?.before || new Chess().fen(), { marks: m ? { [m.from]: 'last', [m.to]: 'last' } : {} });
    $('.lineplay p', view).textContent = m ? `${Math.ceil(at / 2)}${at % 2 ? '.' : '…'} ${m.san}` : 'Start';
    $('[data-go="-1"]').disabled = at === 0; $('[data-go="1"]').disabled = at === moves.length;
  };
  go(0);
  lenses(board);
  const game = $('#gameViews').parentElement;
  const position = $('#position');
  panels($('#gameViews'),'Game review',[['Replay',[$('#replay')]],['Turning points',[$('#turns')]]]);
  $('#backTurns').onclick = () => {
    position.hidden = true;
    $('#detail').replaceChildren();
    game.hidden = false;
    window.scrollTo(0,0);
  };
  view.onclick = (e) => {
    const b = e.target.closest('[data-go],[data-moment]');
    if (!b) return;
    if (b.dataset.go) return go(at + Number(b.dataset.go));
    const m = g.moments.find((x) => x.id === b.dataset.moment);
    go(m.ply);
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
    <section class="card"><h2>Your Chess.com games</h2><p class="small soft">No login needed. New games load each time you open the app.</p>
      <form id="cc"><label for="user">Username</label><input id="user" type="text" autocapitalize="none" autocorrect="off" autocomplete="off" spellcheck="false" value="${esc(c.username)}" required>
      <label for="lim">How many recent games</label><input id="lim" type="number" inputmode="numeric" min="10" max="2000" value="${c.gameLimit}">
      <fieldset style="margin-top:14px"><legend>Include</legend><div class="checks">${['bullet', 'blitz', 'rapid', 'daily'].map((t) => `<label><input type="checkbox" name="tc" value="${t}" ${c.timeClasses.includes(t) ? 'checked' : ''}> ${t[0].toUpperCase() + t.slice(1)}</label>`).join('')}</div></fieldset>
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
  paintRelease();
  $('#appearance').value = c.theme || 'auto';
  $('#appearance').onchange = async e => {
    const theme = e.target.value;
    document.documentElement.dataset.theme = theme;
    await api('PUT','settings',{theme});
    await refresh();
  };
  const saveNames = () => {
    const next = { username: $('#user').value.trim(), aliases: $('#names').value.split(',').map((s) => s.trim()).filter(Boolean), gameLimit: Math.max(10, Math.min(2000, Number($('#lim').value) || 200)), timeClasses: [...[...view.querySelectorAll('[name=tc]:checked')].map((x) => x.value), 'classical'] };
    return api('PUT', 'settings', next).then(() => { state.settings = { ...state.settings, ...next }; return next; });
  };
  $('#cc').onsubmit = async (e) => {
    e.preventDefault();
    if (!view.querySelector('[name=tc]:checked')) return toast('Pick at least one time control.');
    const btn = $('button', e.target);
    btn.disabled = true; btn.textContent = 'Loading your games…';
    const before = state.games.length;
    try { await saveNames(); await sync(); } catch (err) { toast(err.message); }
    btn.disabled = false; btn.textContent = 'Get my games';
    if (state.games.length > before && location.hash === '#setup') location.hash = '#train';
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
    if (!file || (state.games.length && !confirm('Replace everything on this device with the backup?'))) return;
    try { await restore(await file.text()); location.hash = '#train'; location.reload(); } catch (err) { toast(err.message); }
  };
  $('#paste').oninput = (e) => { pasted.text = e.target.value; };
  view.onchange = (e) => { if (e.target.matches('#names, [name=tc], #lim')) saveNames().catch((err) => toast(err.message)); };

  const add = async (texts) => {
    const c2 = await saveNames();
    const known = new Set(state.games.map((g) => g.id));
    let added = 0, total = 0, unknown = 0, filtered = 0, repeats = 0, detected = null;
    toast('Reading your games…');
    for (const text of texts) {
      const r = await fromPgn(text, [c2.username, ...c2.aliases]);
      if (r.games.length && r.detected && ![c2.username, ...c2.aliases].some(n => n.toLowerCase() === r.detected.toLowerCase()) &&
          !confirm('Import these games as ' + r.detected + ' and remember this alias?')) continue;
      const wanted = r.games.filter((g) => !g.time_class || c2.timeClasses.includes(g.time_class));
      total += r.total; unknown += r.skipped; filtered += r.games.length - wanted.length; detected ||= r.detected;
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
    toast([`Added ${plural(added, 'game')}`, repeats && `${repeats} already here`, filtered && `${filtered} in other time controls`, unknown && `${unknown} skipped`].filter(Boolean).join(', '));
    if (added) { pasted.text = ''; location.hash = '#train'; }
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
  const settings = $('.mast a[href="#setup"]');
  settings.textContent = newRelease ? 'Update ↑' : 'Settings';
  if (!$('#releaseStatus')) return;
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
  const list = habits(state.games,state.moments);
  const due = state.moments.filter(m=>m.due_at<=Date.now());
  const dueThemes = new Set(due.map(m=>m.theme));
  const topic = list.find(h=>dueThemes.has(h.theme));
  const ids = session(due, topic, sessionSize());
  const count = state.games.filter(g=>g.analyzed_at).length;
  const title = topic?.name || (ids.length?'Mixed practice':count?'Caught up for today':'Find your first lesson');
  const hint = topic?.habit || (ids.length?'Practice finding the strongest reply.':count?'Review your games or explore your recent patterns.':'Import and analyze games to turn your mistakes into exercises.');
  view.innerHTML = `<section class="hero"><span>Today · ${plural(count,"game")} analyzed</span><h1>${esc(title)}</h1><p>${esc(hint)}</p>
    ${ids.length ? `<button class="btn" id="begin">Start training · ${plural(ids.length,'position')}</button>` :
    state.games.length ? '<a class="btn" href="#games">Review games</a>' : '<a class="btn" href="#setup">Add games</a>'}</section>
    ${jobCard()}${report(state)}
    ${list.length?`<section class="card"><h2>Top practice priority</h2><p>${esc(list[0].name)} · ${list[0].games} of ${count} analyzed games</p><a href="#coach">See the plan →</a></section>`:''}`;
  view.onclick = e=>{
    wireJob(e);
    if(e.target.id==='begin') runSession(ids,topic);
    if(e.target.dataset.day) {
      const d=new Date(+e.target.dataset.day);
      const matches=state.attempts.filter(a=>new Date(a.at).toDateString()===d.toDateString());
      $('#dayNote').textContent=d.toLocaleDateString()+' · '+matches.filter(a=>a.failed_step==='none').length+' solved in '+plural(matches.length,'attempt');
    }
  };
}

function coach() {
  const list=habits(state.games,state.moments);
  const available = new Set(state.moments.filter(m=>m.due_at<=Date.now()).map(m=>m.theme));
  view.innerHTML=`<h1>Your coach</h1><p class="soft">Ranked by total estimated win chance lost. Open a position for the moves and an explanation.</p>
    ${list.slice(0,5).map((h,i)=>`<section class="card"><span class="eyebrow">${i?'Practice next':'First priority'} · ${plural(h.games,'game')}</span>
    <h2>${esc(h.name)}</h2><p>${esc(h.habit)}</p>
    <div class="row"><button class="btn main" data-drill="${i}" ${available.has(h.theme)?'':'disabled'}>${available.has(h.theme)?'Train':'Not due'}</button><button class="btn" data-example="${i}">See example</button></div>
    ${transfer(state,h.theme)}</section>`).join('') || '<p>Analyze games to find your first pattern.</p><a class="btn" href="#games">Review games</a>'}`;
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
