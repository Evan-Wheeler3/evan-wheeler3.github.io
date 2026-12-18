import { balance } from './balance.js?v=18';
// A small tap-to-move chessboard.
import { Chess } from './lib/chess.js';

const FILES = 'abcdefgh';
const NAMES = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };

export class Board {
  // onMove receives { from, to, san } for a legal move. Leave it out for a read-only board.
  constructor(el, { orientation = 'w', onMove = null } = {}) {
    Object.assign(this, { el, orientation, onMove, picked: null, marks: {}, arrows: [] });
    el.classList.add('board');
    this.updateBalance = balance(el);
    el.addEventListener('click', (e) => {
      const sq = e.target.closest('[data-square]')?.dataset.square;
      if (sq && this.onMove) this.tap(sq);
    });
  }

  // marks: { e4: 'last' | 'good' | 'bad' }; arrows: [{ uci, tone }]
  show(fen, { marks = {}, arrows = [], savedWin } = {}) {
    const old = this.chess;
    this.chess = new Chess(fen);
    this.updateBalance(this.chess, savedWin, this.orientation);
    Object.assign(this, { marks, arrows, picked: null });
    this.draw();
    if (!old || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const changed = Array.from(this.el.querySelectorAll('[data-square]')).filter(el=>{
      const s = el.dataset.square;
      return old.get(s)?.color !== this.chess.get(s)?.color || old.get(s)?.type !== this.chess.get(s)?.type;
    });
    if (changed.length !== 2) return;
    const from = changed.find(el=>!this.chess.get(el.dataset.square));
    const to = changed.find(el=>this.chess.get(el.dataset.square));
    const piece = to?.querySelector('svg');
    if (!from || !piece?.animate) return;
    to.style.zIndex = 2;
    piece.animate([{transform:'translate('+(from.offsetLeft-to.offsetLeft)+'px,'+(from.offsetTop-to.offsetTop)+'px)'},{transform:'none'}],
      {duration:200,easing:'ease-out'}).onfinish=()=>{to.style.zIndex='';};
  }

  tap(sq) {
    const piece = this.chess.get(sq);
    if (piece?.color === this.chess.turn()) this.picked = this.picked === sq ? null : sq;
    else if (this.picked) {
      const options = this.chess.moves({ square: this.picked, verbose: true }).filter(m => m.to === sq);
      let move = options[0];
      if (options.length > 1) {
        const choice = prompt('Promote to Q (queen), R (rook), B (bishop) or N (knight)', 'Q');
        move = options.find(m => m.promotion === choice?.trim().toLowerCase());
        if (!move) return;
      }
      this.picked = null;
      this.draw();
      if (move) this.onMove({ from: move.from, to: move.to, promotion: move.promotion, san: move.san });
      return;
    }
    this.draw();
  }

  draw() {
    const flip = this.orientation === 'b';
    const targets = new Map(this.picked ? this.chess.moves({ square: this.picked, verbose: true }).map((m) => [m.to, !!m.captured]) : []);
    let html = '';
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const file = flip ? 7 - f : f, rank = flip ? r + 1 : 8 - r;
      const sq = FILES[file] + rank, p = this.chess.get(sq);
      const cls = ['sq', (file + rank) % 2 ? 'light' : 'dark', this.marks[sq] && `mark-${this.marks[sq]}`, this.picked === sq && 'picked', targets.has(sq) && (targets.get(sq) ? 'target take' : 'target')].filter(Boolean).join(' ');
      const label = `${sq}${p ? `, ${p.color === 'w' ? 'white' : 'black'} ${NAMES[p.type]}` : ''}`;
      const name = this.onMove ? 'button' : 'div';
      html += `<${name} class="${cls}" data-square="${sq}" ${this.onMove ? `type="button" aria-label="${label}"` : ''}>${f === 0 ? `<i class="rank">${rank}</i>` : ''}${r === 7 ? `<i class="file">${FILES[file]}</i>` : ''}${p ? `<svg viewBox="0 0 40 40" aria-hidden="true"><use href="#${p.color}${p.type}"/></svg>` : ''}</${name}>`;
    }
    const at = (sq) => { const f = FILES.indexOf(sq[0]), r = Number(sq[1]) - 1; return flip ? [7.5 - f, r + 0.5] : [f + 0.5, 7.5 - r]; };
    const arrows = this.arrows.map(({ uci, tone }) => {
      const [x1, y1] = at(uci.slice(0, 2)), [x2, y2] = at(uci.slice(2, 4));
      const len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len;
      const hx = x2 - ux * 0.42, hy = y2 - uy * 0.42;
      return `<g class="arrow ${tone}"><line x1="${x1}" y1="${y1}" x2="${hx}" y2="${hy}"/><polygon points="${x2},${y2} ${hx - uy * 0.24},${hy + ux * 0.24} ${hx + uy * 0.24},${hy - ux * 0.24}"/></g>`;
    }).join('');
    const focused = this.el.contains(document.activeElement) ? document.activeElement.dataset.square : null;
    this.el.innerHTML = `<div class="squares">${html}</div><svg class="arrows" viewBox="0 0 8 8" aria-hidden="true">${arrows}</svg>`;
    if(this.reviewMark){
      const target=this.el.querySelector('[data-square="'+this.reviewMark.square+'"]');
      target?.insertAdjacentHTML('beforeend',this.reviewMark.html);
    }
    this.onDraw?.();
    if (focused) this.el.querySelector(`[data-square="${focused}"]`)?.focus({ preventScroll: true });
  }
}

