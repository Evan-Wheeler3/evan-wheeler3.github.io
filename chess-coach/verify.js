// Checks the AI's text against the facts: every move and every "piece on square" must be real.
import { Chess } from './lib/chess.js';

const NAMES = { king: 'k', queen: 'q', rook: 'r', bishop: 'b', knight: 'n', pawn: 'p' };
const MOVE = /\b(O-O-O|O-O|0-0-0|0-0|[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8](?:=[QRBN])?|[a-h][18]=[QRBN])(?![a-z0-9])/g;
const clean = (san) => san.replace(/0/g, 'O').replace(/[+#!?]/g, '');

// Replays every line in the facts and collects the moves and piece placements that occur.
export function groundTruth(facts) {
  const moves = new Set();
  const placed = new Set();
  const note = (chess) => chess.board().flat().filter(Boolean).forEach((p) => placed.add(p.type + p.square));
  const play = (fen, line) => {
    const chess = new Chess(fen);
    note(chess);
    for (const san of line || []) {
      let m;
      try { m = chess.move(san); } catch { return; }
      moves.add(clean(m.san));
      // "Nf3" is a fair way to write "Nbxf3" in prose.
      if (m.piece !== 'p') { moves.add(m.piece.toUpperCase() + m.to); moves.add(m.piece.toUpperCase() + 'x' + m.to); }
      note(chess);
    }
  };
  play(facts.fen, facts.best.line);
  play(facts.fen, [facts.played.move, ...facts.played.replyLine]);
  for (const a of [...(facts.alternatives || []), ...(facts.asked || [])]) play(facts.fen, a.line);
  if (facts.threat) {
    const f = facts.fen.split(' ');
    f[1] = f[1] === 'w' ? 'b' : 'w'; f[3] = '-';
    play(f.join(' '), facts.threat.line);
  }
  if (facts.opponentLastMove) moves.add(clean(facts.opponentLastMove));
  return { moves, placed };
}

export function findProblems(answer, facts) {
  const { moves, placed } = groundTruth(facts);
  const text = Object.values(answer).flat().join('\n');
  const problems = new Set();
  for (const [, san] of text.matchAll(MOVE)) {
    const c = clean(san);
    // "Nf3" can also name a piece that stands on f3.
    if (!moves.has(c) && !(c.length === 3 && placed.has(c[0].toLowerCase() + c.slice(1)))) problems.add(`the move ${san}`);
  }
  for (const [whole, name, square] of text.matchAll(/\b(king|queen|rook|bishop|knight|pawn) (?:is |sits |stands )?(?:on|at) ([a-h][1-8])\b/gi)) {
    if (!placed.has(NAMES[name.toLowerCase()] + square)) problems.add(`"${whole}"`);
  }
  for (const [whole, square, name] of text.matchAll(/\b([a-h][1-8])[- ](king|queen|rook|bishop|knight|pawn)\b/gi)) {
    if (!placed.has(NAMES[name.toLowerCase()] + square.toLowerCase())) problems.add(`"${whole}"`);
  }
  return [...problems];
}
