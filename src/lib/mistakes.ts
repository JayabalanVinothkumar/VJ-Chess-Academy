// Mistake Coach: sorts the player's own errors (from analysed games) into patterns,
// explains each one, and builds drill puzzles – first from the player's games, then
// matching puzzles from the pool.
import { Chess, type Square } from 'chess.js';
import { classify, phaseOf, isMate, clampCp, type GameAnalysis, type ParsedGame, type MoveReview } from './games';
import type { Puzzle } from './puzzles';

export type PatternId = 'hanging' | 'allowedFork' | 'allowedMate' | 'missedMate' | 'missedTactic' | 'endgame' | 'opening' | 'positional';

export interface PatternInfo {
  id: PatternId;
  title: string;
  short: string;
  icon: string;
  why: string;
  rules: string[];
  /** Puzzle theme(s) from the pool that train this pattern. */
  themes: string[];
  drillTitle: string;
}

export const PATTERNS: Record<PatternId, PatternInfo> = {
  hanging: {
    id: 'hanging', icon: '🎯', title: 'Losing material', short: 'Losing material', drillTitle: 'Keep every piece safe',
    why: 'Your move let the opponent win material – a loose piece, or a capture that wins a piece a move or two later.',
    rules: ['Before you let go of a piece, ask: can it be captured on its new square?', 'Check what your move stops defending – the piece behind it may now be loose.', 'Count attackers and defenders on any square where pieces meet.'],
    themes: ['hangingPiece'],
  },
  allowedFork: {
    id: 'allowedFork', icon: '🍴', title: 'Allowing forks', short: 'Forks against you', drillTitle: 'Spot the fork before it lands',
    why: 'Your move let a knight, pawn or queen attack two of your pieces (or your king and a piece) at once.',
    rules: ['Look for squares where an enemy knight could jump to and hit two pieces.', 'Avoid putting your king and queen (or two rooks) a knight-jump apart.', 'After your move, list every check your opponent has.'],
    themes: ['fork'],
  },
  allowedMate: {
    id: 'allowedMate', icon: '👑', title: 'King safety', short: 'Mate threats', drillTitle: 'Defend your king',
    why: 'Your move let your opponent force checkmate – often a weak back rank or an open king.',
    rules: ['Give your castled king an escape square (h3/h6 or g3/g6) when the back rank is weak.', 'Before attacking, check every forcing move your opponent has: checks first.', 'Keep a defender near your king once queens are on the board.'],
    themes: ['backRankMate', 'mateIn1', 'mateIn2'],
  },
  missedMate: {
    id: 'missedMate', icon: '⚡', title: 'Missing checkmates', short: 'Missed mates', drillTitle: 'Find the mate',
    why: 'You had a forced checkmate on the board but played something else.',
    rules: ['When the enemy king is exposed, look at every check first.', 'Ask: after my check, where can the king go? Can I cover those squares?', 'Practise common patterns: back-rank, smothered, queen-and-bishop mates.'],
    themes: ['mateIn1', 'mateIn2', 'mateIn3', 'backRankMate'],
  },
  missedTactic: {
    id: 'missedTactic', icon: '🔍', title: 'Missing winning tactics', short: 'Missed tactics', drillTitle: 'Punish their mistakes',
    why: 'Your opponent left something loose and you didn\'t take the chance to win material.',
    rules: ['After every opponent move, ask: what did it leave undefended?', 'Scan checks, captures and threats – in that order – before any quiet move.', 'If a capture looks free, double-check the recapture, then take it.'],
    themes: ['hangingPiece', 'fork', 'pin', 'skewer', 'discoveredAttack'],
  },
  endgame: {
    id: 'endgame', icon: '♟️', title: 'Endgame technique', short: 'Endgames', drillTitle: 'Win the endgame',
    why: 'With few pieces left, a slow or inaccurate move threw away a good position.',
    rules: ['Activate your king – in the endgame it is a strong piece.', 'Push passed pawns, and put rooks behind them.', 'Use the rule of the square and the opposition before calculating.'],
    themes: ['endgame', 'promotion'],
  },
  opening: {
    id: 'opening', icon: '📖', title: 'Opening errors', short: 'Openings', drillTitle: 'Safe openings',
    why: 'You lost ground in the first 10 moves – usually by leaving the known line or moving the same piece twice.',
    rules: ['Develop knights and bishops before moving the queen.', 'Castle early; don\'t grab pawns that open lines to your king.', 'Drill your repertoire lines in the Academy until they are automatic.'],
    themes: [],
  },
  positional: {
    id: 'positional', icon: '🧭', title: 'Slow, planless moves', short: 'Planless moves', drillTitle: 'Find the strong move',
    why: 'No material was lost, but the move was too slow or passive and let your opponent take over.',
    rules: ['Before each move, name your plan in one sentence.', 'Improve your worst-placed piece.', 'Prefer moves that create threats over passive waiting moves.'],
    themes: ['advantage'],
  },
};

const VAL: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

function moveOf(fen: string, uci?: string) {
  if (!uci) return null;
  try {
    const c = new Chess(fen);
    const m = c.move({ from: uci.slice(0, 2) as Square, to: uci.slice(2, 4) as Square, promotion: (uci[4] as any) || undefined });
    return { c, m };
  } catch { return null; }
}

/** Number of valuable targets (>=3 or king) a piece on `sq` attacks. */
function targets(c: Chess, sq: Square) {
  const piece = c.get(sq);
  if (!piece) return 0;
  // Ask chess.js for captures by switching the side to move.
  const parts = c.fen().split(' ');
  parts[1] = piece.color; parts[3] = '-';
  let n = 0;
  try {
    const t = new Chess(parts.join(' '));
    for (const m of t.moves({ verbose: true, square: sq })) if (m.captured && (m.captured === 'k' || VAL[m.captured] >= 3)) n++;
    // king "captures" are not generated – count checks separately
    if (c.inCheck()) n++;
  } catch { /* illegal side-swap position */ }
  return n;
}

/** Material (P1 N3 B3 R5 Q9) of `color` minus the other side. */
function balance(fen: string, color: 'w' | 'b') {
  let s = 0;
  for (const ch of fen.split(' ')[0]) {
    const v = VAL[ch.toLowerCase()];
    if (v == null) continue;
    s += (ch === ch.toUpperCase() ? 1 : -1) * v * (color === 'w' ? 1 : -1);
  }
  return s;
}

/** How much material `color` loses along a UCI line (first `plies` moves). */
function materialSwing(fen: string, line: string, color: 'w' | 'b', plies = 5) {
  let f = fen;
  const start = balance(f, color);
  for (const u of line.split(' ').filter(Boolean).slice(0, plies)) {
    const r = moveOf(f, u);
    if (!r) break;
    f = r.c.fen();
  }
  // only count the final settled value so a recapture cancels an exchange
  return balance(f, color) - start;
}

export interface MistakeExample { game: ParsedGame; review: MoveReview; pattern: PatternId; timeTrouble: boolean }

export function patternOf(g: ParsedGame, a: GameAnalysis, m: MoveReview): PatternId {
  if (isMate(m.before) && m.before > 0 && !(isMate(m.after) && m.after > 0)) return 'missedMate';
  if (isMate(m.after) && m.after < 0) return 'allowedMate';
  const reply = moveOf(g.fens[m.ply + 1], a.best[m.ply + 1]);
  // What does the opponent's best line win from us over the next few moves?
  const lost = a.lines[m.ply + 1] ? -materialSwing(g.fens[m.ply + 1], a.lines[m.ply + 1], m.color) : 0;
  if (reply && lost >= 2) {
    if (targets(reply.c, reply.m.to as Square) >= 2) return 'allowedFork';
    return 'hanging';
  }
  if (reply && reply.m.captured && VAL[reply.m.captured] >= 3) return 'hanging';
  // What did our best line win that the played move did not?
  const gain = a.lines[m.ply] ? materialSwing(g.fens[m.ply], a.lines[m.ply], m.color) : 0;
  if (m.cpLoss >= 150 && gain >= 2) return 'missedTactic';
  if (m.before >= 150 && m.cpLoss >= 150) {
    const best = moveOf(g.fens[m.ply], m.best);
    if (best && (best.m.captured || best.m.san.includes('+') || targets(best.c, best.m.to as Square) >= 2)) return 'missedTactic';
  }
  const ph = phaseOf(g.fens[m.ply], m.ply);
  if (ph === 'endgame') return 'endgame';
  if (m.ply < 20) return 'opening';
  return 'positional';
}

export function collectMistakes(games: ParsedGame[], analyses: Record<string, GameAnalysis>) {
  const out: MistakeExample[] = [];
  let myMoves = 0;
  const phases = { opening: { moves: 0, errors: 0 }, middlegame: { moves: 0, errors: 0 }, endgame: { moves: 0, errors: 0 } };
  const pieces: Record<string, number> = {};
  let analysed = 0;
  for (const g of games) {
    const a = analyses[g.rec.id];
    if (!a) continue;
    analysed++;
    for (const m of classify(g, a)) {
      if (m.color !== g.myColor || m.cls === 'book') continue;
      myMoves++;
      const ph = phaseOf(g.fens[m.ply], m.ply);
      phases[ph].moves++;
      if (!['mistake', 'blunder', 'miss'].includes(m.cls)) continue;
      // ignore "errors" in positions that stay completely winning or lost
      if (Math.min(clampCp(m.before), 1000) < -500) continue;
      phases[ph].errors++;
      const p = g.sans[m.ply][0];
      const piece = 'NBRQK'.includes(p) ? p : 'P';
      pieces[piece] = (pieces[piece] ?? 0) + 1;
      const clock = g.clocks[m.ply];
      out.push({ game: g, review: m, pattern: patternOf(g, a, m), timeTrouble: clock != null && clock < Math.max(15, g.base * 0.1) });
    }
  }
  const byPattern = new Map<PatternId, MistakeExample[]>();
  for (const e of out) byPattern.set(e.pattern, [...(byPattern.get(e.pattern) ?? []), e]);
  // Weight blunders higher so the ranking reflects points lost, not just counts.
  // Tactical patterns are the quickest wins below 1500, so "planless" counts for less.
  const weight = (e: MistakeExample) => (e.review.cls === 'blunder' ? 3 : e.review.cls === 'miss' ? 2 : 1.5) * (e.pattern === 'positional' ? 0.5 : 1);
  const ranked = [...byPattern.entries()]
    .map(([id, ex]) => ({ info: PATTERNS[id], examples: ex.sort((x, y) => y.game.date.getTime() - x.game.date.getTime()), score: ex.reduce((s, e) => s + weight(e), 0) }))
    .sort((a, b) => b.score - a.score);
  return { analysed, myMoves, total: out.length, phases, pieces, ranked, timeTrouble: out.filter((e) => e.timeTrouble).length, per100: myMoves ? (out.length / myMoves) * 100 : 0 };
}
export type MistakeReport = ReturnType<typeof collectMistakes>;

/** A one-move puzzle from the player's own game: the opponent's move, then find the best reply. */
export function puzzleFromMistake(e: MistakeExample, a: GameAnalysis): Puzzle | null {
  const { game: g, review: m } = e;
  if (m.ply < 1 || !m.best) return null;
  const moveNo = Math.floor(m.ply / 2) + 1;
  return {
    id: `M-${g.rec.id}-${m.ply}`,
    fen: g.fens[m.ply - 1],
    moves: [g.ucis[m.ply - 1], m.best],
    rating: Math.max(600, g.myRating),
    themes: ['fromYourGame', ...PATTERNS[e.pattern].themes.slice(0, 1)],
    opening: '',
    custom: true,
    note: `Your game vs ${g.opponent}, move ${moveNo}. You played ${m.san} here.`,
    // Any move that keeps the evaluation within 0.6 of the engine's best also counts.
    targetCp: m.before,
    solverColor: m.color,
  } as Puzzle;
}
