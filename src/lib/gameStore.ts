// Shared store for the user's games, Chess.com stats and engine analyses.
// Before a username is connected, it serves the bundled demo games (clearly labelled).
import { useSyncExternalStore } from 'react';
import { Chess } from 'chess.js';
import demo from '../data/demo.json';
import { load, save, remove } from './storage';
import { loadRecent, getMonth, getStats, getArchives, ApiError, type PlayerStats } from './chesscom';
import { parseGame, toWhiteCp, type GameAnalysis, type GameRecord, type ParsedGame } from './games';
import { engine, isMobile } from './engine';

interface State {
  username: string | null;
  demo: boolean;
  records: GameRecord[];
  parsed: ParsedGame[];
  archives: string[];
  nextArchive: number;
  stats: PlayerStats | null;
  loading: boolean;
  loadingOlder: boolean;
  error: { kind: string; message: string } | null;
  analyses: Record<string, GameAnalysis>;
  progress: Record<string, number>;
  batch: { running: boolean; done: number; total: number };
}

const demoData = demo as unknown as { username: string; rating: number; games: GameRecord[]; analyses: Record<string, GameAnalysis> };

let state: State = init();
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const set = (p: Partial<State>) => { state = { ...state, ...p }; emit(); };

function parseAll(records: GameRecord[], user: string) {
  return records.map((r) => parseGame(r, user)).filter(Boolean).sort((a, b) => b!.date.getTime() - a!.date.getTime()) as ParsedGame[];
}

function init(): State {
  const username = load<string | null>('username', null);
  const base = { archives: [], nextArchive: -1, loading: false, loadingOlder: false, error: null, progress: {}, batch: { running: false, done: 0, total: 0 } };
  if (!username) {
    return { ...base, username: null, demo: true, records: demoData.games, parsed: parseAll(demoData.games, demoData.username), stats: { blitz: demoData.rating }, analyses: { ...demoData.analyses } };
  }
  const records = load<GameRecord[]>(`games:${username.toLowerCase()}`, []);
  const analyses: Record<string, GameAnalysis> = {};
  for (const r of records) {
    const a = load<GameAnalysis | null>(`an:${r.id}`, null);
    if (a) analyses[r.id] = a;
  }
  return { ...base, username, demo: false, records, parsed: parseAll(records, username), stats: load('stats:' + username.toLowerCase(), null), analyses };
}

export function useGames() {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);
}
export const getGameState = () => state;
export const demoUsername = demoData.username;

export async function connect(username: string) {
  const u = username.trim();
  if (!u) return;
  set({ loading: true, error: null });
  try {
    const [{ games, archives, nextIndex }, stats] = await Promise.all([loadRecent(u), getStats(u).catch(() => null)]);
    save('username', u);
    save(`games:${u.toLowerCase()}`, games);
    if (stats) save('stats:' + u.toLowerCase(), stats);
    const analyses: Record<string, GameAnalysis> = {};
    for (const r of games) { const a = load<GameAnalysis | null>(`an:${r.id}`, null); if (a) analyses[r.id] = a; }
    set({ username: u, demo: false, records: games, parsed: parseAll(games, u), archives, nextArchive: nextIndex, stats, analyses, loading: false });
  } catch (e) {
    const err = e instanceof ApiError ? e : new ApiError('other', String(e));
    set({ loading: false, error: { kind: err.kind, message: err.message } });
  }
}

/** Re-fetch for a saved username (called on app start). */
export async function refresh() {
  if (state.username) await connect(state.username);
}

export async function loadOlder() {
  if (!state.username || state.loadingOlder) return;
  set({ loadingOlder: true, error: null });
  try {
    let archives = state.archives;
    let idx = state.nextArchive;
    if (!archives.length) {
      // Cached games: find the archive month just before the oldest game we hold.
      archives = await getArchives(state.username);
      const oldest = state.records.at(-1);
      const ym = oldest ? new Date(oldest.end_time * 1000).toISOString().slice(0, 7).replace('-', '/') : '';
      const pos = archives.findIndex((a) => a.endsWith(ym));
      idx = (pos < 0 ? archives.length : pos) - 1;
    }
    if (idx < 0) { set({ loadingOlder: false }); return; }
    const older = await getMonth(archives[idx]);
    const seen = new Set(state.records.map((r) => r.id));
    const records = [...state.records, ...older.filter((r) => !seen.has(r.id))].sort((a, b) => b.end_time - a.end_time);
    save(`games:${state.username.toLowerCase()}`, records);
    set({ records, parsed: parseAll(records, state.username), archives, nextArchive: idx - 1, loadingOlder: false });
  } catch (e) {
    const err = e instanceof ApiError ? e : new ApiError('other', String(e));
    set({ loadingOlder: false, error: { kind: err.kind, message: err.message } });
  }
}

/** Fetch only the newest month(s) and merge in any games played since the last load.
 *  Returns how many new games arrived. */
export async function refreshLatest(): Promise<number> {
  if (!state.username) return 0;
  const u = state.username;
  set({ loading: true, error: null });
  try {
    const archives = await getArchives(u);
    const recent = archives.slice(-2); // current month + previous (covers month boundaries)
    const fresh = (await Promise.all(recent.map((a) => getMonth(a)))).flat();
    const stats = await getStats(u).catch(() => state.stats);
    const seen = new Set(state.records.map((r) => r.id));
    const added = fresh.filter((r) => !seen.has(r.id));
    const records = [...added, ...state.records].sort((a, b) => b.end_time - a.end_time);
    save(`games:${u.toLowerCase()}`, records);
    if (stats) save('stats:' + u.toLowerCase(), stats);
    set({ records, parsed: parseAll(records, u), archives, nextArchive: state.nextArchive < 0 ? archives.length - 4 : state.nextArchive, stats, loading: false });
    return added.length;
  } catch (e) {
    const err = e instanceof ApiError ? e : new ApiError('other', String(e));
    set({ loading: false, error: { kind: err.kind, message: err.message } });
    return -1;
  }
}

export function disconnect() {
  remove('username');
  state = init();
  emit();
}

export const clearError = () => set({ error: null });

/** Analyse one game with Stockfish (depth 12–14 desktop, 10 on mobile). */
export async function analyse(id: string, depth = isMobile() ? 10 : 12): Promise<GameAnalysis | null> {
  if (state.analyses[id]) return state.analyses[id];
  const g = state.parsed.find((p) => p.rec.id === id);
  if (!g) return null;
  const evals: number[] = [], best: string[] = [], second: (number | null)[] = [], lines: string[] = [];
  for (let i = 0; i < g.fens.length; i++) {
    const fen = g.fens[i];
    const c = new Chess(fen);
    if (c.isGameOver()) {
      evals.push(c.isCheckmate() ? (c.turn() === 'w' ? -10000 : 10000) : 0);
      best.push(''); second.push(null); lines.push('');
    } else {
      const a = await engine.analyse(fen, { depth, multipv: 2 });
      const turn = c.turn();
      evals.push(toWhiteCp(a.lines[0] ?? {}, turn));
      best.push(a.best);
      second.push(a.lines[1] ? toWhiteCp(a.lines[1], turn) : null);
      lines.push((a.lines[0]?.pv ?? []).slice(0, 6).join(' '));
    }
    set({ progress: { ...state.progress, [id]: (i + 1) / g.fens.length } });
  }
  const result: GameAnalysis = { depth, evals, best, second, lines };
  if (!state.demo) save(`an:${id}`, result);
  set({ analyses: { ...state.analyses, [id]: result } });
  return result;
}

let cancelBatch = false;
export async function analyseAll(ids: string[]) {
  const todo = ids.filter((id) => !state.analyses[id]);
  cancelBatch = false;
  set({ batch: { running: true, done: 0, total: todo.length } });
  for (let i = 0; i < todo.length && !cancelBatch; i++) {
    try { await analyse(todo[i]); } catch { break; }
    set({ batch: { running: true, done: i + 1, total: todo.length } });
  }
  set({ batch: { ...state.batch, running: false } });
}
export const stopBatch = () => { cancelBatch = true; };
