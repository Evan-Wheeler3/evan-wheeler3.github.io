// Turns a PGN into coaching material: key moments, verified facts and endgames reached.
import { Chess } from './lib/chess.js';

const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const MISTAKE = 10;      // win-chance points lost before a move counts as a mistake
const MAX_MOMENTS = 6;   // per game
const other = (c) => (c === 'w' ? 'b' : 'w');
const round = (n) => Math.round(n);

export const THEMES = {
  hung_moved: { name: 'Moving a piece to an unsafe square', habit: 'Before you let go of a piece, check what can capture it where it lands.' },
  ignored_threat: { name: 'Missing a threat that was already there', habit: 'After every opponent move, ask what it attacks before you look at your own ideas.' },
  allowed_tactic: { name: 'Allowing a tactic', habit: 'Picture your move on the board, then look at every check and capture your opponent has.' },
  allowed_mate: { name: 'Allowing checkmate', habit: 'When your king is short of squares, look at the opponent\'s checks first.' },
  missed_mate: { name: 'Missing a checkmate', habit: 'When their king is exposed, go through every check you have, including the silly-looking ones.' },
  missed_tactic: { name: 'Missing a chance to win material', habit: 'Scan checks, captures and attacks on every move, not just when something feels on.' },
  opening: { name: 'Opening choices', habit: 'In the opening, choose the move that develops a piece or fights for the center.' },
  plan: { name: 'Middlegame plans', habit: 'When nothing is forced, find your worst-placed piece and improve it.' },
  endgame: { name: 'Endgame technique', habit: 'In endgames, get your king and rooks active before grabbing pawns.' },
  control: { name: 'Handled well', habit: '' },
};

// ---------- Position helpers ----------

const pieces = (chess) => chess.board().flat().filter(Boolean);

export function phaseOf(chess, ply) {
  const big = pieces(chess).filter((p) => !'pk'.includes(p.type)).length;
  if (big <= 6) return 'endgame';
  return ply < 20 && big >= 11 ? 'opening' : 'middlegame';
}

// "RB v RN" means you have rook and bishop against rook and knight. Pawns are left out.
export function materialOf(chess, me) {
  const side = (c) => ['q', 'r', 'b', 'n'].map((t) => t.toUpperCase().repeat(pieces(chess).filter((p) => p.color === c && p.type === t).length)).join('') || 'K';
  return `${side(me)} v ${side(other(me))}`;
}

const balance = (chess, me) => pieces(chess).reduce((n, p) => n + (p.color === me ? 1 : -1) * VALUE[p.type], 0);

// Plays engine moves and returns readable notation, stopping at anything illegal.
export function toSan(fen, uci, max = 8) {
  const chess = new Chess(fen);
  const out = [];
  for (const m of uci.slice(0, max)) {
    try { out.push(chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }).san); } catch { break; }
  }
  return { san: out, end: chess };
}

// Material change for `me` once the captures in a line have settled.
export function swing(fen, uci, me) {
  const chess = new Chess(fen);
  const start = balance(chess, me);
  let settled = 0;
  for (const m of uci.slice(0, 8)) {
    let move;
    try { move = chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }); } catch { break; }
    const now = balance(chess, me) - start;
    if (!move.captured && !move.promotion && !chess.inCheck()) { settled = now; if (now) break; }
    else settled = now;
  }
  return settled;
}

// The same position with the other side to move: what would they do if you passed?
export function passTurn(fen) {
  const f = fen.split(' ');
  if (new Chess(fen).inCheck()) return null;
  f[1] = other(f[1]); f[3] = '-';
  try { return new Chess(f.join(' ')).fen(); } catch { return null; }
}

// Pieces that are attacked and either undefended or attacked by something cheaper.
function loosePieces(chess, color) {
  return pieces(chess).filter((p) => p.color === color && p.type !== 'k').flatMap((p) => {
    const hitters = chess.attackers(p.square, other(color));
    if (!hitters.length) return [];
    const guarded = chess.attackers(p.square, color).length > 0;
    const cheaper = hitters.some((s) => VALUE[chess.get(s).type] < VALUE[p.type] && chess.get(s).type !== 'k');
    if (guarded && !cheaper) return [];
    return [{ piece: p.type.toUpperCase(), square: p.square, attackedFrom: hitters, defended: guarded }];
  });
}

export function pieceList(chess) {
  const list = { white: [], black: [] };
  for (const p of pieces(chess)) list[p.color === 'w' ? 'white' : 'black'].push(p.type.toUpperCase() + p.square);
  return list;
}

// ---------- Facts about one position ----------

// Everything the coach is allowed to know. `played` is a move in standard notation.
export async function studyPosition(engine, fen, played, nodes = 500000) {
  const chess = new Chess(fen);
  const me = chess.turn();
  const top = await engine.search(fen, { nodes, multipv: 3 });
  const after = new Chess(fen);
  const move = after.move(played);
  const playedUci = move.from + move.to + (move.promotion || '');
  let reply = [];
  let winAfter;
  if (after.isCheckmate()) winAfter = 100;
  else if (after.isDraw() || after.isStalemate()) winAfter = 50;
  else { reply = await engine.search(after.fen(), { nodes }); winAfter = 100 - reply[0].win; }

  const passed = passTurn(fen);
  let threat = null;
  if (passed) {
    const [t] = await engine.search(passed, { nodes: nodes / 2 });
    // A threat is real if letting it happen costs you clearly more than having the move is worth.
    const gain = t ? top[0].win - (100 - t.win) : 0;
    const wins = t ? -swing(passed, t.pv, me) : 0;
    if (t?.pv.length && gain >= 12) {
      threat = { move: toSan(passed, t.pv, 1).san[0], uci: t.pv[0], line: toSan(passed, t.pv, 5).san, positional: wins < 1 && !(t.mate > 0), winsMaterial: Math.max(0, wins), mate: t.mate > 0 };
    }
  }

  return {
    fen,
    you: me === 'w' ? 'white' : 'black',
    pieces: pieceList(chess),
    inCheck: chess.inCheck(),
    winChanceBefore: round(top[0].win),
    best: { move: toSan(fen, top[0].pv, 1).san[0], uci: top[0].pv[0], line: toSan(fen, top[0].pv).san, materialChange: swing(fen, top[0].pv, me), mateIn: top[0].mate > 0 ? top[0].mate : null },
    alternatives: top.slice(1).map((l) => ({ move: toSan(fen, l.pv, 1).san[0], line: toSan(fen, l.pv, 5).san, winChance: round(l.win) })),
    played: {
      move: move.san, uci: playedUci, winChanceAfter: round(winAfter),
      replyLine: reply[0] ? toSan(after.fen(), reply[0].pv).san : [],
      replyUci: reply[0]?.pv.slice(0, 8) || [],
      materialChange: reply[0] ? swing(fen, [playedUci, ...reply[0].pv], me) : 0,
      allowsMateIn: reply[0]?.mate > 0 ? reply[0].mate : null,
    },
    threat,
    yourLoosePieces: loosePieces(chess, me),
    theirLoosePieces: loosePieces(chess, other(me)),
  };
}

function themeOf(facts, phase) {
  const { best, played, threat, fen } = facts;
  if (played.allowsMateIn && played.allowsMateIn <= 8) return 'allowed_mate';
  if (best.mateIn && best.mateIn <= 8) return 'missed_mate';
  if (played.materialChange <= -2 && played.materialChange < best.materialChange) {
    const reply = played.replyUci[0];
    if (reply && reply.slice(2, 4) === played.uci.slice(2, 4) && !new Chess(fen).get(played.uci.slice(2, 4))) return 'hung_moved';
    if (threat && reply && threat.uci === reply) return 'ignored_threat';
    return 'allowed_tactic';
  }
  if (best.materialChange >= 2 && best.materialChange > played.materialChange) return 'missed_tactic';
  return phase === 'middlegame' ? 'plan' : phase;
}

// ---------- Whole game ----------

const clockOf = (comment) => {
  const m = comment?.match(/%clk (\d+):(\d+):([\d.]+)/);
  return m ? m[1] * 3600 + m[2] * 60 + Number(m[3]) : null;
};

export async function analyzeGame(engine, game, onProgress = () => {}) {
  const chess = new Chess();
  chess.loadPgn(game.pgn);
  const moves = chess.history({ verbose: true });
  const clocks = new Map(chess.getComments().map((c) => [c.fen, clockOf(c.comment)]));
  const fens = moves.length ? [moves[0].before, ...moves.map((m) => m.after)] : [];
  const me = game.color;

  // First pass: a quick look at every position, as your win chance.
  const win = [], ratings=[];
  for (let i = 0; i < fens.length; i++) {
    const pos = new Chess(fens[i]);
    if (pos.isCheckmate()) win.push(pos.turn() === me ? 0 : 100);
    else if (pos.isStalemate() || pos.isInsufficientMaterial()) win.push(50);
    else {
      const [l] = await engine.search(fens[i]);
      win.push(pos.turn() === me ? l.win : 100 - l.win);
      if(moves[i])ratings[i]=l;
    }
    onProgress(0.75 * ((i + 1) / fens.length));
  }

  const mine = moves.map((m, i) => ({ m, i, loss: win[i] - win[i + 1] })).filter(({ m }) => m.color === me);
  const suspects = mine.filter(({ i, loss }) => loss >= MISTAKE && win[i + 1] < 85).sort((a, b) => b.loss - a.loss).slice(0, MAX_MOMENTS);
  const goodOnes = mine.filter(({ m, i, loss }) => loss < 2 && i >= 16 && win[i] > 25 && win[i] < 80 && !m.captured && !new Chess(m.before).inCheck() && new Chess(m.before).moves().length > 10);
  const control = goodOnes[Math.floor(goodOnes.length / 2)];

  const base = Number(game.pgn.match(/\[TimeControl "(\d+)/)?.[1]) || null;
  const pressure = mine.some(({m}) => {
    const time = clocks.get(m.after);
    return time != null && time < Math.max(20, base * 0.1);
  });
  const moments = [];
  // A quiet game can still teach a good decision. Prefer a real choice later
  // in the game over a forced reply or a book move on the first turn.
  const fallback = mine.filter(({i,m})=>i>0 && new Chess(m.before).moves().length>1)
    .sort((a,b)=>Number(!!b.m.san.endsWith('#'))-Number(!!a.m.san.endsWith('#')) ||
       Math.abs(a.loss)-Math.abs(b.loss) || b.i-a.i)[0];
  const jobs = [...suspects.map((s) => [s, 'mistake']), ...(control ? [[control, 'control']] : [])];
  if(fallback && fallback!==control && !suspects.includes(fallback)) jobs.push([fallback,'fallback']);
  for (const [n, [{ m, i }, type]] of jobs.entries()) {
    if(type==='fallback' && moments.length) break;
    const facts = await studyPosition(engine, m.before, m.san);
    const loss = facts.winChanceBefore - facts.played.winChanceAfter;
    onProgress(0.75 + 0.25 * ((n + 1) / jobs.length));
    // The deeper look has the final say.
    const kind=loss>=MISTAKE?'mistake':'control';
    if(kind==='control' && (loss>3 || type==='mistake' && moments.length)) continue;
    const pos = new Chess(m.before);
    const phase = phaseOf(pos, i);
    const clock = clocks.get(m.after) ?? null;
    facts.phase = phase;
    facts.moveNumber = Math.floor(i / 2) + 1;
    facts.clockSeconds = clock;
    facts.kind = kind;
    facts.theme = kind === 'control' ? 'control' : themeOf(facts, phase);
    facts.themeName = THEMES[facts.theme].name;
    facts.opponentLastMove = i > 0 ? moves[i - 1].san : null;
    facts.opponentLastUci = i > 0 ? moves[i - 1].from + moves[i - 1].to : null;
    moments.push({
      ply: i, kind, theme: facts.theme, phase, material: materialOf(pos, me),
      win_loss: Math.max(0, loss), low_time: clock !== null && (clock < 20 || (base && clock < base * 0.1)), facts,
    });
  }

  // Endgames that lasted at least 4 half-moves, with how you stood when each one began.
  const endgames = [];
  let run = null;
  for (let i = 0; i <= fens.length; i++) {
    const pos = i < fens.length ? new Chess(fens[i]) : null;
    const sig = pos && phaseOf(pos, i) === 'endgame' ? materialOf(pos, me) : null;
    if (run && sig !== run.sig) {
      if (i - run.from >= 4 && !endgames.some((e) => e.sig === run.sig)) endgames.push({ sig: run.sig, start: round(win[run.from]), end: round(win[i - 1]) });
      run = null;
    }
    if (sig && !run) run = { sig, from: i };
  }

  const marks=moves.map((m,i)=>{
    const top=ratings[i], reply=ratings[i+1];
    const after=m.color===me?win[i+1]:100-win[i+1];
    return top?gradeMove(m,top.pv[0],top.win,after,top.pv,top.mate>0,reply?.mate<0):null;
  });
  for(const m of moments)marks[m.ply]=factGrade(m.facts);
  return { summary: { marks, lessonChecked:true, pressure, moves: Math.ceil(moves.length / 2), graph: win.map(round), endgames }, moments };
}


// Local review labels. Scores use the mover's perspective, on a 0–100 scale.
export function gradeMove(move,best,before,after,pv=[],mate=false,keepsMate=false){
 if(!best||!Number.isFinite(before)||!Number.isFinite(after))return null;
 const top=best===move.from+move.to+(move.promotion||'');
 const loss=before-after;
 let label='Good';
 if(top){
  label='Best';
  // Require a verified, accepted sacrifice that stays down material in the PV.
  if(VALUE[move.piece]>=3 && !move.promotion && before>=50 && after>=48 && pv.length>=4 &&
     pv[1].slice(2,4)===move.to && VALUE[move.piece]-(VALUE[move.captured]||0)>=2 &&
     swing(move.before,pv,move.color)<=-2 && new Chess(move.before).moves().length>1) label='Brilliant';
 }else if((mate&&!keepsMate&&after<90)||(before>=75&&after<=55&&after>=35))label='Miss';
 else if(loss>=25)label='Blunder';
 else if(loss>=10)label='Mistake';
 return {label,best};
}
export function factGrade(f,choice){
 const p=choice||f.played;
 const move=new Chess(f.fen).move(p.move);
 const pv=[];
 if(p.move===f.best.move){
  const c=new Chess(f.fen);
  for(const san of f.best.line.slice(0,8)){
   const m=c.move(san);pv.push(m.from+m.to+(m.promotion||''));
  }
 }
 return gradeMove(move,f.best.uci,f.winChanceBefore,p.winChance??p.winChanceAfter,pv,!!f.best.mateIn,!!p.matesIn);
}
