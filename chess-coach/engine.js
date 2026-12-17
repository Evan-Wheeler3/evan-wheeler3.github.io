// Thin wrapper around Stockfish running in a Web Worker. One search at a time.

export class Engine {
  constructor(path = 'engine/stockfish-19-lite-single.js') {
    this.worker = new Worker(path);
    this.listeners = new Set();
    this.queue = Promise.resolve();
    this.worker.onmessage = (e) => {
      const line = typeof e.data === 'string' ? e.data : e.data?.data;
      if (line) for (const fn of [...this.listeners]) fn(line);
    };
    this.ready = new Promise((resolve, reject) => {
      const fail = () => reject(new Error('Stockfish did not start in this browser.'));
      this.worker.onerror = fail;
      const timer = setTimeout(fail, 45000);
      const on = (line) => {
        if (line === 'uciok') this.send('isready');
        if (line === 'readyok') { clearTimeout(timer); this.listeners.delete(on); resolve(); }
      };
      this.listeners.add(on);
      this.send('uci');
    });
    this.ready.catch(() => {});
  }

  send(cmd) { this.worker.postMessage(cmd); }

  // Returns lines best first: [{ cp, mate, win, pv: [uci, ...] }], scored for the side to move.
  search(fen, { nodes = 150000, multipv = 1 } = {}) {
    const job = this.queue.then(() => this.ready).then(() => new Promise((resolve) => {
      const lines = [];
      const on = (line) => {
        if (line.startsWith('info ') && line.includes(' pv ') && !/(lower|upper)bound/.test(line)) {
          const n = Number(line.match(/ multipv (\d+)/)?.[1] || 1);
          const [, type, value] = line.match(/ score (cp|mate) (-?\d+)/) || [];
          if (!type) return;
          const score = type === 'mate' ? { cp: null, mate: Number(value) } : { cp: Number(value), mate: null };
          lines[n - 1] = { ...score, win: winChance(score), pv: line.split(' pv ')[1].trim().split(' ') };
        } else if (line.startsWith('bestmove')) {
          this.listeners.delete(on);
          resolve(lines.filter(Boolean));
        }
      };
      this.listeners.add(on);
      this.send(`setoption name MultiPV value ${multipv}`);
      this.send(`position fen ${fen}`);
      this.send(`go nodes ${nodes}`);
    }));
    this.queue = job.catch(() => {});
    return job;
  }
}

// Centipawns to expected score (0-100), using the curve Lichess fitted to human games.
export function winChance({ cp, mate }) {
  if (mate !== null && mate !== undefined) return mate > 0 ? 100 : 0;
  return 100 / (1 + Math.exp(-0.00368208 * cp));
}


// Board readings and game analysis share a single serialized worker.
let sharedEngine;
export const getEngine = () => (sharedEngine ||= new Engine());
