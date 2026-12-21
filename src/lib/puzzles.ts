// Puzzle pool: lazy-loaded chunked JSON in public/puzzles (Lichess CSV row shape),
// plus a small built-in fallback set so the trainer works even if chunks fail to load.
import { eloUpdate, targetRating } from './rating';
import { load, save, todayKey } from './storage';

/** [id, fen, "uci uci ...", rating, "themes", openingTag] – moves[0] is the opponent's move. */
export type PuzzleRow = [string, string, string, number, string, string];
export interface Puzzle { id: string; fen: string; moves: string[]; rating: number; themes: string[]; opening: string; custom?: boolean; note?: string;
  /** Game puzzles: evaluation (solver's view, centipawns) of the best move; close alternatives also count. */
  targetCp?: number; solverColor?: 'w' | 'b' }

const toPuzzle = (r: PuzzleRow): Puzzle => ({ id: r[0], fen: r[1], moves: r[2].split(' '), rating: r[3], themes: r[4].split(' ').filter(Boolean), opening: r[5] });

// Hand-checked fallback set (engine-verified at build time by the test suite).
const FALLBACK: PuzzleRow[] = [
  ['F001', '6k1/5ppp/8/8/8/8/5PPP/3R2K1 b - - 0 1', 'h7h6 d1d8', 600, 'mate mateIn1 backRankMate', ''],
  ['F002', 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR b KQkq - 3 3', 'g8f6 f3f7', 650, 'mate mateIn1', 'italian'],
  ['F003', 'rnbqkb1r/pppp1ppp/5n2/4p3/4P3/5N2/PPPPQPPP/RNB1KB1R b KQkq - 3 3', 'f6e4 e2e4', 800, 'hangingPiece', ''],
];

interface Index { source: string; total: number; chunks: { file: string; count: number }[] }

class Pool {
  private index: Index | null = null;
  private loaded = new Set<string>();
  puzzles: Puzzle[] = FALLBACK.map(toPuzzle);
  private loading: Promise<void> | null = null;
  source = 'built-in';

  async init() {
    if (this.index) return;
    try {
      const res = await fetch(import.meta.env.BASE_URL + 'puzzles/index.json');
      this.index = await res.json();
      this.source = this.index!.source;
      await this.loadMore(3);
    } catch {
      this.index = { source: 'built-in', total: FALLBACK.length, chunks: [] };
    }
  }

  get total() { return this.index?.total ?? this.puzzles.length; }
  get exhaustedChunks() { return !this.index || this.index.chunks.every((c) => this.loaded.has(c.file)); }

  async loadMore(n = 1) {
    if (this.loading) return this.loading;
    this.loading = (async () => {
      const todo = (this.index?.chunks ?? []).filter((c) => !this.loaded.has(c.file)).slice(0, n);
      for (const c of todo) {
        try {
          const rows: PuzzleRow[] = await (await fetch(import.meta.env.BASE_URL + 'puzzles/' + c.file)).json();
          this.loaded.add(c.file);
          const seen = new Set(this.puzzles.map((p) => p.id));
          this.puzzles.push(...rows.map(toPuzzle).filter((p) => !seen.has(p.id)));
        } catch { this.loaded.add(c.file); }
      }
    })();
    await this.loading;
    this.loading = null;
  }
}
export const pool = new Pool();

// ---------- user progress ----------
export interface PuzzleProgress {
  rating: number;
  history: { t: number; r: number }[];
  attempts: Record<string, { ok: number; fail: number; last: number }>;
  streak: number;
  bestStreak: number;
  solved: number;
  failed: number;
  totalTime: number;
  rushBest: number;
  custom: Puzzle[];
  daily: Record<string, number>;
}
const KEY = 'puzzles';
export const defaultProgress = (start = 1050): PuzzleProgress => ({ rating: start, history: [{ t: Date.now(), r: start }], attempts: {}, streak: 0, bestStreak: 0, solved: 0, failed: 0, totalTime: 0, rushBest: 0, custom: [], daily: {} });
export const getProgress = () => load<PuzzleProgress>(KEY, defaultProgress());
export const setProgress = (p: PuzzleProgress) => save(KEY, p);

export function recordResult(p: Puzzle, ok: boolean, seconds: number, rated = true): { before: number; after: number } {
  const pr = getProgress();
  const before = pr.rating;
  const prev = pr.attempts[p.id];
  const after = rated ? eloUpdate(before, p.rating, ok, !!prev) : before;
  const day = todayKey();
  const next: PuzzleProgress = {
    ...pr,
    rating: after,
    history: rated ? [...pr.history, { t: Date.now(), r: after }].slice(-300) : pr.history,
    attempts: { ...pr.attempts, [p.id]: { ok: (prev?.ok ?? 0) + (ok ? 1 : 0), fail: (prev?.fail ?? 0) + (ok ? 0 : 1), last: Date.now() } },
    streak: ok ? pr.streak + 1 : 0,
    bestStreak: Math.max(pr.bestStreak, ok ? pr.streak + 1 : 0),
    solved: pr.solved + (ok ? 1 : 0),
    failed: pr.failed + (ok ? 0 : 1),
    totalTime: pr.totalTime + seconds,
    daily: { ...pr.daily, [day]: (pr.daily[day] ?? 0) + 1 },
  };
  setProgress(next);
  return { before, after };
}

export function addCustomPuzzle(p: Puzzle) {
  const pr = getProgress();
  if (pr.custom.some((c) => c.id === p.id)) return;
  setProgress({ ...pr, custom: [p, ...pr.custom].slice(0, 200) });
}

export type Mode = 'rated' | 'themed' | 'opening' | 'rush' | 'review';
export const THEMES: { id: string; label: string }[] = [
  { id: 'fork', label: 'Fork' }, { id: 'pin', label: 'Pin' }, { id: 'skewer', label: 'Skewer' },
  { id: 'discoveredAttack', label: 'Discovered attack' }, { id: 'backRankMate', label: 'Back-rank mate' },
  { id: 'deflection', label: 'Deflection' }, { id: 'mateIn1', label: 'Mate in 1' }, { id: 'mateIn2', label: 'Mate in 2' },
  { id: 'mateIn3', label: 'Mate in 3' }, { id: 'hangingPiece', label: 'Hanging piece' }, { id: 'endgame', label: 'Endgame' },
  { id: 'promotion', label: 'Promotion' },
];

/** Pick the next puzzle. Never runs out: unseen near the target → load more chunks →
 *  failed puzzles first → reshuffle everything. */
export async function nextPuzzle(opts: { mode: Mode; theme?: string; openings?: string[]; rushIndex?: number; exclude?: Set<string> }): Promise<Puzzle | null> {
  await pool.init();
  const pr = getProgress();
  const ex = opts.exclude ?? new Set<string>();
  if (opts.mode === 'review') {
    const failed = [...pool.puzzles, ...pr.custom].filter((p) => (pr.attempts[p.id]?.fail ?? 0) > (pr.attempts[p.id]?.ok ?? 0) || (p.custom && !pr.attempts[p.id]?.ok));
    const list = failed.filter((p) => !ex.has(p.id));
    return list.length ? list[Math.floor(Math.random() * list.length)] : null;
  }
  const filter = (p: Puzzle) => {
    if (opts.mode === 'themed' && opts.theme) return p.themes.includes(opts.theme) || (opts.theme === 'mate' && p.themes.includes('mate'));
    if (opts.mode === 'opening') return !!p.opening && (!opts.openings?.length || opts.openings.includes(p.opening));
    return true;
  };
  const target = opts.mode === 'rush' ? 500 + (opts.rushIndex ?? 0) * 60 : targetRating(pr.rating);
  for (let attempt = 0; attempt < 6; attempt++) {
    const window = 100 + attempt * 100;
    const fresh = pool.puzzles.filter((p) => filter(p) && !ex.has(p.id) && !pr.attempts[p.id] && Math.abs(p.rating - target) <= window);
    if (fresh.length) return fresh[Math.floor(Math.random() * fresh.length)];
    if (!pool.exhaustedChunks) { await pool.loadMore(2); continue; }
  }
  // Pool exhausted for this filter: failed ones first, then any (reshuffled), nearest rating first.
  const any = pool.puzzles.filter((p) => filter(p) && !ex.has(p.id));
  const failed = any.filter((p) => (pr.attempts[p.id]?.fail ?? 0) > 0);
  const list = (failed.length ? failed : any).sort((a, b) => Math.abs(a.rating - target) - Math.abs(b.rating - target)).slice(0, 25);
  return list.length ? list[Math.floor(Math.random() * list.length)] : null;
}

/** `n` unseen pool puzzles with any of `themes` (or an opening tag), nearest the user's rating first. */
export async function themedSet(opts: { themes: string[]; openingOnly?: boolean; n: number; exclude?: Set<string> }): Promise<Puzzle[]> {
  await pool.init();
  const pr = getProgress();
  const ex = opts.exclude ?? new Set<string>();
  const match = (p: Puzzle) => !ex.has(p.id) && (opts.openingOnly ? !!p.opening : opts.themes.some((t) => p.themes.includes(t)));
  for (let i = 0; i < 4 && pool.puzzles.filter(match).length < opts.n * 3 && !pool.exhaustedChunks; i++) await pool.loadMore(2);
  const target = targetRating(pr.rating);
  const all = pool.puzzles.filter(match);
  const fresh = all.filter((p) => !pr.attempts[p.id]);
  const list = (fresh.length >= opts.n ? fresh : all).sort((a, b) => Math.abs(a.rating - target) - Math.abs(b.rating - target)).slice(0, opts.n * 4);
  return list.sort(() => Math.random() - 0.5).slice(0, opts.n).sort((a, b) => a.rating - b.rating);
}
