// Stockfish (WASM, lite single-thread) in a Web Worker, behind a promise queue.
// If the worker cannot start, `available` turns false and callers fall back.

export interface PV { cp?: number; mate?: number; pv: string[]; depth: number }
export interface Analysis { lines: PV[]; best: string }

type Job = { cmd: string[]; multipv: number; resolve: (a: Analysis) => void; reject: (e: unknown) => void };

class Engine {
  private worker: Worker | null = null;
  private ready: Promise<boolean> | null = null;
  private queue: Job[] = [];
  private busy = false;
  available: boolean | null = null;

  init(): Promise<boolean> {
    if (this.ready) return this.ready;
    this.ready = new Promise<boolean>((resolve) => {
      try {
        const w = new Worker(import.meta.env.BASE_URL + 'engine/stockfish.js');
        const to = setTimeout(() => { this.available = false; resolve(false); }, 15000);
        w.onerror = () => { clearTimeout(to); this.available = false; resolve(false); };
        const onBoot = (e: MessageEvent) => {
          if (String(e.data).startsWith('uciok')) {
            w.postMessage('setoption name Hash value 32');
            w.postMessage('isready');
          } else if (String(e.data).startsWith('readyok')) {
            clearTimeout(to);
            w.removeEventListener('message', onBoot);
            this.worker = w;
            this.available = true;
            resolve(true);
          }
        };
        w.addEventListener('message', onBoot);
        w.postMessage('uci');
      } catch {
        this.available = false;
        resolve(false);
      }
    });
    return this.ready;
  }

  private pump() {
    if (this.busy || !this.worker) return;
    const job = this.queue.shift();
    if (!job) return;
    this.busy = true;
    const lines: PV[] = [];
    const w = this.worker;
    const onMsg = (e: MessageEvent) => {
      const s = String(e.data);
      if (s.startsWith('info') && s.includes(' pv ')) {
        const idx = Number(/ multipv (\d+)/.exec(s)?.[1] ?? 1) - 1;
        const depth = Number(/ depth (\d+)/.exec(s)?.[1] ?? 0);
        const cp = /score cp (-?\d+)/.exec(s);
        const mate = /score mate (-?\d+)/.exec(s);
        const pv = s.split(' pv ')[1].trim().split(' ');
        lines[idx] = { depth, pv, cp: cp ? Number(cp[1]) : undefined, mate: mate ? Number(mate[1]) : undefined };
      } else if (s.startsWith('bestmove')) {
        w.removeEventListener('message', onMsg);
        this.busy = false;
        job.resolve({ lines: lines.filter(Boolean), best: s.split(' ')[1] });
        this.pump();
      }
    };
    w.addEventListener('message', onMsg);
    job.cmd.forEach((c) => w.postMessage(c));
  }

  /** Scores are from the side to move's point of view (UCI convention). */
  async analyse(fen: string, opts: { depth?: number; multipv?: number; movetime?: number } = {}): Promise<Analysis> {
    if (!(await this.init())) throw new Error('engine unavailable');
    const mpv = opts.multipv ?? 1;
    return new Promise((resolve, reject) => {
      this.queue.push({
        multipv: mpv,
        resolve, reject,
        cmd: [
          'setoption name Skill Level value 20',
          `setoption name MultiPV value ${mpv}`,
          `position fen ${fen}`,
          opts.movetime ? `go movetime ${opts.movetime}` : `go depth ${opts.depth ?? 12}`,
        ],
      });
      this.pump();
    });
  }

  /** Play a move at a given strength (skill 0–20). */
  async play(fen: string, skill: number, movetime = 300): Promise<string> {
    if (!(await this.init())) throw new Error('engine unavailable');
    return new Promise((resolve, reject) => {
      this.queue.push({
        multipv: 1,
        resolve: (a) => resolve(a.best), reject,
        cmd: ['setoption name MultiPV value 1', `setoption name Skill Level value ${skill}`, `position fen ${fen}`, `go movetime ${movetime}`],
      });
      this.pump();
    });
  }

  stop() { this.worker?.postMessage('stop'); }
  clear() { this.queue.forEach((j) => j.reject(new Error('cancelled'))); this.queue = []; }
}

export const engine = new Engine();
export const isMobile = () => typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches;
