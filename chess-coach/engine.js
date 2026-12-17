// Thin wrapper around Stockfish running in a Web Worker. One search at a time.

export class Engine {
  constructor(path = 'engine/stockfish-19-lite-single.js') {
    this.queue = Promise.resolve();
    this.path = path;
    this.start(false);
  }

  start(recovery) {
    const wasm = new URL('./engine/stockfish-19-lite-single.wasm?retry=11', import.meta.url);
    const fallback = './engine-recovery.js?v=11#' + encodeURIComponent(wasm.href);
    const worker = new Worker(new URL(recovery ? fallback : this.path, import.meta.url));
    this.worker = worker;

    this.listeners = new Set();
    worker.onmessage = e => {
      const line = typeof e.data === 'string' ? e.data : e.data?.data;
      if (typeof line === 'string') for (const fn of [...this.listeners]) fn(line.trim());
    };
    this.ready = new Promise((resolve,reject)=>{
      let timer;
      const fail = reason => {
        clearTimeout(timer);
        worker.terminate();
        if (worker !== this.worker) return;
        this.failed = true;
        const error = new Error(reason);
        reject(error);
        this.abortSearch?.(error);
      };
      worker.onerror = () => fail('Stockfish failed to load or stopped.');
      worker.onmessageerror = () => fail('Stockfish response error.');
      timer = setTimeout(()=>fail('Stockfish startup timed out.'), 15000);
      const on = line => {
        if (line === 'uciok') this.send('isready');
        if (line === 'readyok') { clearTimeout(timer); this.listeners.delete(on); resolve(); }
      };
      this.listeners.add(on);
      this.send('uci');
    });
    this.ready.catch(()=>{});
  }

  send(cmd) { this.worker.postMessage(cmd); }

  // Returns lines best first: [{ cp, mate, win, pv: [uci, ...] }], scored for the side to move.
  search(fen, { nodes = 150000, multipv = 1 } = {}) {
    const job = this.queue.then(async () => {
      for (let attempt=0; attempt<2; attempt++) {
        try {
          await this.ready;
          if (this.failed) throw Error('Stockfish stopped.');
          return await this.run(fen, nodes, multipv);
        } catch (error) {
          this.worker.terminate();
          this.failed = true;
          if (attempt) throw Object.assign(error,{engineFailure:true});
          this.failed = false;
          this.start(true);
        }
      }
    });
    this.queue = job.catch(() => {});
    return job;
  }

  run(fen, nodes, multipv) {
    return new Promise((resolve,reject) => {
      const timeout = setTimeout(()=>this.abortSearch?.(Error('Stockfish search timed out.')),nodes<=120000?12000:60000);
      const finish = () => {
        clearTimeout(timeout);
        this.abortSearch = null;
        this.listeners.delete(on);
      };
      this.abortSearch = err => { finish(); reject(err); };
      const lines = [];
      const on = (line) => {
        if (line.startsWith('info ') && line.includes(' pv ') && !/(lower|upper)bound/.test(line)) {
          const n = Number(line.match(/ multipv (\d+)/)?.[1] || 1);
          const [, type, value] = line.match(/ score (cp|mate) (-?\d+)/) || [];
          if (!type) return;
          const score = type === 'mate' ? { cp: null, mate: Number(value) } : { cp: Number(value), mate: null };
          lines[n - 1] = { ...score, win: winChance(score), pv: line.split(' pv ')[1].trim().split(' ') };
        } else if (line.startsWith('bestmove')) {
          finish();
          if (!lines.length && !/bestmove (0000|\(none\))/.test(line)) reject(Error('No Stockfish score.'));
          else resolve(lines.filter(Boolean));
        }
      };
      this.listeners.add(on);
      this.send(`setoption name MultiPV value ${multipv}`);
      this.send(`position fen ${fen}`);
      this.send(`go nodes ${nodes}`);
    });
  }
}

// Centipawns to expected score (0-100), using the curve Lichess fitted to human games.
export function winChance({ cp, mate }) {
  if (mate !== null && mate !== undefined) return mate > 0 ? 100 : 0;
  return 100 / (1 + Math.exp(-0.00368208 * cp));
}


// Board readings and game analysis share a single serialized worker.
let sharedEngine;
export function getEngine() {
  if (!sharedEngine || sharedEngine.failed) sharedEngine = new Engine();
  return sharedEngine;
}
